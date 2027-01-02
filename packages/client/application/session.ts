import type {
  ActorKey,
  Client,
  CommandAnswer,
  Me,
  Millis,
  Ref,
  ServerEvent,
  WorkspaceId,
  WriteId,
} from '../../protocol/src/index.ts';
import { failed, type Refusal } from '../domain/answer.ts';
import { isIn, NOBODY, NOWHERE, openingOf } from '../domain/person.ts';
import type { ClientNeeds } from '../domain/ports.ts';
import { hasKey } from '../domain/way.ts';
import type { LineState } from './actor-line.ts';
import type { Keep } from './keep.ts';
import type { Waiting } from './outbox.ts';
import type { Pass, Routes } from './routes.ts';
import type { Ground, Here, OpenClient, Sendable } from './types.ts';
import { Workspace } from './workspace.ts';

export type Start = {
  me: Me;
  ws: WorkspaceId /** When the server said who it is. null: that's only what the device remembers. */;
  toldAt: Millis | null;
};
/** For this long what GET /me said counts as said just now. */
const JUST_NOW: Millis = 10_000;

/** One person on one device, from opening the app until they sign out. */
export class Session implements OpenClient {
  readonly #needs: ClientNeeds;
  readonly #routes: Routes;
  readonly #keep: Keep;
  readonly #listeners = new Set<(event: ServerEvent) => void>();
  readonly #watchers = new Set<() => void>();
  #me: Me;
  #toldAt: Millis | null;
  #workspace: Workspace | null = null;
  #here: Here;
  #waiting: readonly Waiting[] = [];

  constructor({ needs, routes, keep }: { needs: ClientNeeds; routes: Routes; keep: Keep }, { me, ws, toldAt }: Start) {
    this.#needs = needs;
    this.#routes = routes;
    this.#keep = keep;
    this.#me = me;
    this.#toldAt = toldAt;
    this.#here = { line: 'behind', me, workspaceId: ws };
    routes.onNobody = () => void this.#ended();
    this.#enter(ws, toldAt === null ? 'offline' : 'behind');
  }

  #enter(ws: WorkspaceId, state: LineState): void {
    void this.#keep.putPerson({ me: this.#me, ws });
    const workspace: Workspace = new Workspace(
      ws,
      {
        needs: this.#needs,
        routes: this.#routes,
        shelf: this.#keep.shelf(this.#me.id, ws),
        pass: () => this.#passFor(workspace),
        hear: (event) => this.#tell(event),
        changed: () => this.#look(),
        refused: (why) => this.#say(why),
      },
      state,
    );
    this.#workspace = workspace;
    this.#look();
    workspace.open();
  }
  /** Before each new pass it's asked who is signed in. Someone else may be by now, and nothing of this person may go out as theirs. */
  async #passFor(workspace: Workspace): Promise<Pass | null> {
    const isFresh = this.#toldAt !== null && this.#needs.clock.now() - this.#toldAt < JUST_NOW;
    if (!isFresh && !(await this.#isStillHere(workspace))) return null;
    return this.#workspace === workspace ? this.#routes.pass(workspace.id) : null;
  }
  async #isStillHere(workspace: Workspace): Promise<boolean> {
    const who = await this.#routes.who();
    if (this.#workspace !== workspace || who.kind === 'no_connection') return false;
    if (who.kind === 'nobody' || who.me.id !== this.#me.id) {
      await this.#ended();
      return false;
    }
    this.#toldAt = this.#needs.clock.now();
    this.#me = who.me;
    if (isIn(who.me, workspace.id)) {
      void this.#keep.putPerson({ me: who.me, ws: workspace.id });
      this.#look();
      return true;
    }
    await this.#movedOut(workspace);
    return false;
  }
  /** They were taken out of this workspace. What's here of it isn't theirs to see any more. */
  async #movedOut(workspace: Workspace): Promise<void> {
    const next = openingOf(this.#me, undefined);
    if (next === undefined) return this.#ended();
    await workspace.leave('NOT_ALLOWED');
    this.#enter(next, 'behind');
  }

  connection(): Here {
    return this.#here;
  }
  /** Draws the page again when something on it changed. */
  #look(): void {
    const { line = 'offline', id = NOWHERE } = this.#workspace
      ? { line: this.#workspace.line, id: this.#workspace.id }
      : {};
    const me = JSON.stringify(this.#me) === JSON.stringify(this.#here.me) ? this.#here.me : this.#me;
    if (this.#here.line !== line || this.#here.me !== me || this.#here.workspaceId !== id)
      this.#here = { line, me, workspaceId: id };
    const waiting = this.#workspace?.outbox.waiting() ?? [];
    if (waiting.length > 0 || this.#waiting.length > 0) this.#waiting = waiting;
    for (const watcher of [...this.#watchers]) watcher();
  }
  #tell(event: ServerEvent): void {
    for (const listener of [...this.#listeners]) {
      try {
        listener(event);
      } catch (error) {
        // One part of a screen that breaks may not take the line from the others. It's still a fault, and says so.
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  }
  /** Something was refused, and there's nobody left whose press it was. So the page is told. */
  #say({ code, retryAt }: Refusal): void {
    this.#tell({ type: 'error', code, seq: 0, at: this.#needs.clock.now(), ...(retryAt !== undefined && { retryAt }) });
  }
  on(listener: (event: ServerEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  readonly read: Client['read'] = async (command, input, on) => {
    const workspace = this.#workspace;
    const answer = (await workspace?.look({ command, input, on })) ?? null;
    return this.#stillFrom(workspace, answer ?? failed('PROVIDER_DOWN')) as Awaited<
      ReturnType<typeof this.read<typeof command>>
    >;
  };
  readonly run: Client['run'] = (command, input, on) =>
    this.#press(command, input, on).answer as ReturnType<typeof this.run<typeof command>>;
  #press(command: WriteId, input: unknown, on?: ActorKey): { key: string; answer: Promise<CommandAnswer> } {
    const key = this.#needs.newKey();
    const workspace = this.#workspace;
    const answer = workspace?.press({ type: 'run_command', command, input }, { key, on });
    return { key, answer: answer ?? Promise.resolve(failed('NOT_SIGNED_IN')) };
  }
  readonly send = async (message: Sendable): Promise<void> => {
    const workspace = this.#workspace;
    const send = (): CommandAnswer | Promise<CommandAnswer> => {
      if (!workspace) return failed('NOT_SIGNED_IN');
      return hasKey(message.type) ? workspace.press(message, { key: this.#needs.newKey() }) : workspace.tell(message);
    };
    const answer = await send();
    if (answer.kind === 'failed') throw answer.error;
  };
  /** What comes back after the person has gone somewhere else is of the place they left. */
  #stillFrom<T>(workspace: Workspace | null, answer: CommandAnswer<T>): CommandAnswer<T> {
    if (!this.#workspace) return failed('NOT_SIGNED_IN');
    return this.#workspace === workspace ? answer : failed('PROVIDER_DOWN');
  }
  async #route<T>(ask: (ws: WorkspaceId) => Promise<CommandAnswer<T>>): Promise<CommandAnswer<T>> {
    const workspace = this.#workspace;
    return workspace ? this.#stillFrom(workspace, await ask(workspace.id)) : failed('NOT_SIGNED_IN');
  }
  readonly upload: Client['upload'] = (file, name, progress) =>
    this.#route((ws) => this.#routes.upload(ws, { file, name, progress }));
  readonly write: Client['write'] = (sound) => this.#route((ws) => this.#routes.write(ws, sound));
  readonly connect: Client['connect'] = (provider, again) =>
    this.#route((ws) => this.#routes.start(ws, provider, again));
  readonly open = (ref: Ref): void => this.#needs.open(ref);
  waiting(): readonly Waiting[] {
    return this.#waiting;
  }
  forget(key: string): void {
    this.#workspace?.outbox.forget(key);
  }

  async switchTo(ws: WorkspaceId): Promise<void> {
    const workspace = this.#workspace;
    if (!workspace) throw failed('NOT_SIGNED_IN').error;
    if (ws === workspace.id) return;
    if (!isIn(this.#me, ws)) throw failed('NOT_FOUND').error;
    await workspace.finish();
    // Someone signed out, or pressed twice, while the last words went out.
    if (this.#workspace !== workspace) return;
    const state = workspace.line === 'offline' ? 'offline' : 'behind';
    await workspace.leave('PROVIDER_DOWN');
    this.#enter(ws, state);
  }

  /** The device is emptied first, also without a connection. Rejected: the session itself may still stand, so call it again when the line is back. */
  async signOut(): Promise<void> {
    const [emptied] = await Promise.allSettled([this.#ended()]);
    const answer = await this.#routes.signOut();
    if (emptied.status === 'rejected') throw failed('INTERNAL').error;
    if (answer.kind === 'failed' && answer.error.code !== 'NOT_SIGNED_IN') throw answer.error;
  }
  /** Nobody is signed in any more. First it's gone from the page, then from the device. */
  async #ended(): Promise<void> {
    const workspace = this.#workspace;
    const user = this.#me.id;
    if (!workspace) return;
    this.#workspace = null;
    this.#me = NOBODY;
    this.#look();
    const left = workspace.leave('NOT_SIGNED_IN');
    this.#listeners.clear();
    await left;
    await this.#keep.empty(user);
  }
  async close(): Promise<void> {
    this.#workspace?.close();
    this.#listeners.clear();
    this.#watchers.clear();
    await this.#keep.settled();
  }

  readonly ground: Ground = {
    here: () => this.#here,
    onHere: (listener) => {
      this.#watchers.add(listener);
      return () => this.#watchers.delete(listener);
    },
    isOpen: () => this.#workspace !== null,
    stateOf: (question) => this.#workspace?.reads.stateOf(question) ?? GONE,
    listen: (question, listener) => this.#workspace?.reads.listen(question, listener) ?? (() => undefined),
    again: (question) => this.#workspace?.reads.again(question),
    press: (command, input, on) => this.#press(command, input, on),
    goTo: (ws) => void this.switchTo(ws).catch((why: Refusal) => this.#say(why)),
    waiting: () => this.#waiting,
  };
}
const GONE = { state: 'loading' } as const;
