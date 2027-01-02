// The gateway in front of the actors: who's signed in, tokens, commands over HTTP, and the lines. All of it in memory, with the test's own clock.
import type { Me } from '../../../contracts/protocol/client.ts';
import type { ErrorCode } from '../../../contracts/protocol/errors.ts';
import { ERROR_STATUS } from '../../../contracts/protocol/errors.ts';
import type { Millis, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import type { CommandAnswer } from '../../../contracts/protocol/wire.ts';
import { Actor, Connection } from './actor.ts';
import type { Answered, Asked, Line, LineListener } from './built.ts';
import { agentOf, MEERA, MINUTE } from './people.ts';

const TOKEN_LASTS = 15 * MINUTE;
const refusal = (code: ErrorCode): Answered => ({ status: ERROR_STATUS[code], body: { error: { code } } });
const answered = (answer: CommandAnswer): Answered => {
  if (answer.kind === 'done') return { status: 200, body: { output: answer.output } };
  if (answer.kind === 'waiting') return { status: 202, body: { approvalId: answer.approvalId } };
  return { status: ERROR_STATUS[answer.error.code], body: { error: answer.error } };
};
/** What fetch says when nothing gets through. */
const noConnection = (): Error => new TypeError('Failed to fetch');

export class Server {
  readonly #now: () => Millis;
  readonly #actors = new Map<string, Actor>();
  readonly #tokens: { token: string; exp: Millis; actors: string[] }[] = [];
  me: Me | null = MEERA;
  /** false: nothing gets through, neither a request nor a line. */
  isUp = true;
  /** Every request that got through, as 'POST /api/auth/sign-out'. */
  readonly asked: string[] = [];
  /** How often someone tried, also in vain. */
  tries = 0;
  constructor(now: () => Millis) {
    this.#now = now;
  }

  /** The person's own agent in a workspace. */
  agent(ws: WorkspaceId): Actor {
    const name = agentOf(ws);
    const found = this.#actors.get(name) ?? new Actor(this.#now);
    this.#actors.set(name, found);
    return found;
  }
  get faults(): string[] {
    return [...this.#actors.values()].flatMap((actor) => actor.faults);
  }
  get openLines(): number {
    return [...this.#actors.values()].flatMap((actor) => [...actor.lines].filter((line) => line.isOpen)).length;
  }
  /** Ends every line in the middle of whatever it was doing. 1006 is what a browser says when nobody said goodbye. */
  cut(code = 1006): void {
    for (const actor of this.#actors.values()) {
      actor.lose();
      for (const line of actor.lines) line.end(code);
    }
  }

  ask(asked: Asked): Promise<Answered> {
    this.tries += 1;
    if (!this.isUp) return Promise.reject(noConnection());
    this.asked.push(`${asked.method} ${asked.path}`);
    const command = /^\/api\/v1\/workspaces\/([^/]+)\/commands\/([^/?]+)$/.exec(asked.path);
    if (command) return this.#command(asked, command[1] as WorkspaceId, command[2] ?? '');
    return Promise.resolve(this.#route(asked));
  }
  connect(path: string, protocols: readonly string[], listener: LineListener): Line {
    this.tries += 1;
    const line = new Connection(listener);
    const sent = [path, ...protocols].join(' ');
    const pass = this.#tokens.find((t) => sent.includes(t.token));
    const name = /^\/socket\/([^?]+)/.exec(path)?.[1] ?? '';
    const actor = this.#actors.get(decodeURIComponent(name));
    // A line opens or fails after connect() has given it back, as a WebSocket does.
    queueMicrotask(() => {
      if (!this.isUp) return line.end(1006);
      if (!actor || !pass?.actors.includes(decodeURIComponent(name)) || pass.exp <= this.#now()) return line.end(4401);
      listener.opened();
      actor.welcome(line);
    });
    return {
      send: (text) => {
        if (line.isOpen && this.isUp) actor?.hear(line, text);
      },
      close: () => line.end(1000),
    };
  }

  #isMine(ws: string): boolean {
    return this.me?.workspaces.some((w) => w.id === ws) ?? false;
  }
  #route(asked: Asked): Answered {
    if (asked.path === '/api/auth/sign-out') {
      this.me = null;
      return { status: 200, body: { success: true } };
    }
    if (!this.me) return refusal('NOT_SIGNED_IN');
    if (asked.path === '/api/v1/me') return { status: 200, body: this.me };
    const ws = /^\/api\/v1\/workspaces\/([^/]+)\/actor-token$/.exec(asked.path)?.[1];
    return ws && this.#isMine(ws) ? this.#token(ws as WorkspaceId, asked.body) : refusal('NOT_FOUND');
  }
  #token(ws: WorkspaceId, body: unknown): Answered {
    this.agent(ws);
    const { actors = [] } = (body ?? {}) as { actors?: string[] };
    const names = actors.length ? actors : [agentOf(ws)];
    const made = { token: `token-${this.#tokens.length + 1}-end`, exp: this.#now() + TOKEN_LASTS, actors: names };
    this.#tokens.push(made);
    return { status: 200, body: made };
  }
  #command(asked: Asked, ws: WorkspaceId, what: string): Promise<Answered> {
    if (!this.me) return Promise.resolve(refusal('NOT_SIGNED_IN'));
    if (!this.#isMine(ws)) return Promise.resolve(refusal('NOT_FOUND'));
    const actor = this.agent(ws);
    const key = Object.entries(asked.headers ?? {}).find(([name]) => name.toLowerCase() === 'idempotency-key')?.[1];
    const { input } = (asked.body ?? {}) as { input?: unknown };
    if (!key) actor.faults.push(`${what} came without an Idempotency-Key`);
    return new Promise((resolve, reject) => {
      const lost = (): void => reject(noConnection());
      actor.whenReleased(() => {
        const answer = actor.act({ key: key ?? `none-${this.tries}`, what, input });
        if (answer) resolve(answered(answer));
        else lost();
      }, lost);
    });
  }
}
