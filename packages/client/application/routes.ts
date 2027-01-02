import { z } from 'zod';
import type { ActorKey, Client, CommandAnswer, Me, Millis, Ref, WorkspaceId } from '../../protocol/src/index.ts';
import { answerOf, failed, outputOf } from '../domain/answer.ts';
import { readMe } from '../domain/person.ts';
import type { Answered, Asked, ClientNeeds } from '../domain/ports.ts';
import { Lost } from './lost.ts';

const API = '/api/v1';
const MOST_BYTES = 30 * 1024 * 1024;
const PATIENCE: Millis = 15_000;

/** What opens a line to one actor, for 15 minutes. */
export type Pass = { readonly token: string; readonly exp: Millis; readonly actor: string };
export type WhoIsIt = { kind: 'person'; me: Me } | { kind: 'nobody' } | { kind: 'no_connection' };
export type CommandCall = { ws: WorkspaceId; command: string; input: unknown; on: ActorKey; key?: string };
type Uploaded = Awaited<ReturnType<Client['upload']>>;
type Written = Awaited<ReturnType<Client['write']>>;
type Started = Awaited<ReturnType<Client['connect']>>;

const passShape = z.object({ token: z.string().min(1), exp: z.number(), actors: z.array(z.string().min(1)).min(1) });
const uploadShape = z.object({
  ref: z.string() as unknown as z.ZodType<Ref>,
  name: z.string(),
  type: z.string(),
  bytes: z.number(),
});

/** Everything that goes over HTTP and not over the line. */
export class Routes {
  readonly #needs: Pick<ClientNeeds, 'ask' | 'newKey' | 'clock'>;
  /** The session isn't there any more. */
  onNobody: () => void = () => undefined;

  constructor(needs: Pick<ClientNeeds, 'ask' | 'newKey' | 'clock'>) {
    this.#needs = needs;
  }

  async #ask(asked: Asked): Promise<Answered> {
    const answered = await this.#needs.ask(asked).catch(() => {
      throw new Lost();
    });
    if (answered.status === 401) this.onNobody();
    return answered;
  }
  #key(): { 'Idempotency-Key': string } {
    return { 'Idempotency-Key': this.#needs.newKey() };
  }
  /** A request that says nothing for this long is as good as no connection. */
  #soon<T>(work: Promise<T>): Promise<T | null> {
    return new Promise((resolve) => {
      const stop = this.#needs.clock.after(PATIENCE, () => resolve(null));
      work
        .catch(() => null)
        .then((value) => {
          stop();
          resolve(value);
        }, resolve);
    });
  }

  async who(): Promise<WhoIsIt> {
    const answered = await this.#soon(this.#needs.ask({ method: 'GET', path: `${API}/me` }));
    if (answered?.status === 401) return { kind: 'nobody' };
    const me = answered?.status === 200 ? readMe(answered.body) : null;
    return me ? { kind: 'person', me } : { kind: 'no_connection' };
  }
  /** For the person's own agent in this workspace: an empty list asks for it, and the answer names it. */
  async pass(ws: WorkspaceId): Promise<Pass | null> {
    const path = `${API}/workspaces/${ws}/actor-token`;
    const answered = await this.#soon(this.#ask({ method: 'POST', path, body: { actors: [] } }));
    const read = answered && outputOf(passShape, answered.status, answered.body);
    if (read?.kind !== 'done') return null;
    const [actor = ''] = read.output.actors;
    return { token: read.output.token, exp: read.output.exp, actor };
  }
  /** A command for another actor than the person's own agent. The line goes to that one only. */
  async command({ ws, command, input, on, key }: CommandCall): Promise<CommandAnswer> {
    const { status, body } = await this.#ask({
      method: 'POST',
      path: `${API}/workspaces/${ws}/commands/${encodeURIComponent(command)}`,
      ...(key === undefined ? {} : { headers: { 'Idempotency-Key': key } }),
      body: { actorKey: on, input },
    });
    const answer = answerOf(status, body);
    if (!answer) throw new Lost();
    return answer;
  }
  /** Ends the session itself. */
  async signOut(): Promise<CommandAnswer<unknown>> {
    return this.#post('/api/auth/sign-out', {}, z.unknown());
  }

  async #post<T>(
    path: string,
    body: unknown,
    shape: z.ZodType<T>,
    more: Partial<Asked> = {},
  ): Promise<CommandAnswer<T>> {
    try {
      const headers = { ...more.headers, ...this.#key() };
      const answered = await this.#ask({ method: 'POST', path, body, ...more, headers });
      return outputOf(shape, answered.status, answered.body) ?? failed('PROVIDER_DOWN');
    } catch (error) {
      if (error instanceof Lost) return failed('PROVIDER_DOWN');
      throw error;
    }
  }
  async upload(
    ws: WorkspaceId,
    { file, name, progress }: { file: Blob; name: string; progress?: ((share: number) => void) | undefined },
  ): Promise<Uploaded> {
    if (file.size > MOST_BYTES) return failed('BAD_INPUT');
    const headers = {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(name),
    };
    return this.#post(`${API}/workspaces/${ws}/uploads`, file, uploadShape, { headers, ...(progress && { progress }) });
  }
  write(ws: WorkspaceId, sound: Blob): Promise<Written> {
    const headers = { 'Content-Type': sound.type || 'application/octet-stream' };
    return this.#post(`${API}/workspaces/${ws}/speech`, sound, z.object({ text: z.string() }), { headers });
  }
  start(ws: WorkspaceId, provider: string, again?: string): Promise<Started> {
    const path = `${API}/workspaces/${ws}/connections/${encodeURIComponent(provider)}/start`;
    return this.#post(path, again === undefined ? {} : { again }, z.object({ url: z.string() }));
  }
}
