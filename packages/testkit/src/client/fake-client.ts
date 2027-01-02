import type {
  Client,
  ClientCommand,
  CommandAnswer,
  CommandId,
  Me,
  Ref,
  ServerEvent,
  StoredEvent,
  WorkspaceId,
} from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../../world/index.ts';
import { inTurn } from '../core.ts';
import { type Ground, makeHooks } from './hooks.ts';
import { meOf, NOBODY, NOWHERE } from './me.ts';
import { Lines, News } from './news.ts';
import { Reads } from './reads.ts';
import { FakeServer, failed } from './server.ts';
import type { FakeClient, FakeClientOptions, Line } from './types.ts';
import { wayOf } from './way.ts';

type Sendable = Parameters<Client['send']>[0];
type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
type Keyless = Exclude<ClientCommand, Keyed>;
type Place = { ws: WorkspaceId; line: Line };
const MOST_BYTES = 30 * 1024 * 1024;
const DONE: CommandAnswer = { kind: 'done', output: undefined };
const WATCHES: readonly Keyless['type'][] = ['watch_run', 'watch_hand', 'unwatch_hand'];
const ALL_KEYLESS: Record<Keyless['type'], true> = {
  resume: true,
  watch_run: true,
  watch_hand: true,
  unwatch_hand: true,
  hand_signal: true,
  hand_input: true,
  doc_sync: true,
  doc_update: true,
  doc_here: true,
};
const isKeyless = (message: Sendable): message is Keyless => Object.hasOwn(ALL_KEYLESS, message.type);

/** One person in front of one or more worlds. Everything happens at once, and nothing leaves. */
class Desk {
  readonly sent: ClientCommand[] = [];
  readonly opened: Ref[] = [];
  readonly news = new News();
  readonly reads: Reads;
  readonly server: FakeServer;
  readonly #lines: Lines;
  readonly #row = inTurn();
  readonly #moves = new Set<() => void>();
  #me: Me;
  #place: Place;
  #keys = 0;
  #seq = 0;

  constructor(world: LanternWorld, { others = [], me, line = 'online' }: FakeClientOptions) {
    this.server = new FakeServer([world, ...others]);
    this.#me = meOf([world, ...others], me);
    this.#place = { ws: world.workspace.id, line };
    this.#lines = new Lines(line);
    this.reads = new Reads(({ ws, command, input }) => {
      const at = this.server.worldOf(ws)?.workspace.at ?? 0;
      return { answer: this.server.ask(ws, this.#me.id, command, input), at };
    }, line);
  }

  readonly me = () => this.#me;
  readonly place = () => this.#place;
  readonly onPlace = (listener: () => void): (() => void) => {
    this.#moves.add(listener);
    return () => {
      this.#moves.delete(listener);
    };
  };

  #move(place: Partial<Place>): void {
    this.#place = { ...this.#place, ...place };
    this.#lines.become(this.#place.line);
    for (const listener of [...this.#moves]) listener();
  }

  /** What still waits is refused: nobody is there any more to see it go out. */
  readonly switchTo = (ws: WorkspaceId): void => {
    if (ws === this.#place.ws) return;
    if (!this.#me.workspaces.some(({ id }) => id === ws)) {
      this.emit({ type: 'error', code: 'NOT_FOUND', ...this.#stored() });
      return;
    }
    if (!this.server.worldOf(ws)) throw new Error(`The fake client has no world for ${ws}. Put it in others`);
    this.#move({ ws });
  };

  readonly open = (ref: Ref): void => {
    this.opened.push(ref);
  };

  readonly emit = (event: ServerEvent): void => {
    this.news.emit(event);
    this.reads.tell(event);
  };

  readonly setLine = (line: Line): void => {
    this.#move({ line });
    this.reads.setLine(line);
  };

  key(): string {
    this.#keys += 1;
    return `press-${this.#keys}`;
  }

  #stored(): Pick<StoredEvent, 'seq' | 'at'> {
    this.#seq += 1;
    return { seq: this.#seq, at: this.server.worldOf(this.#place.ws)?.workspace.at ?? 0 };
  }

  /** The code of why something from that workspace can't go out. Left out: it can. */
  async #stopped(ws: WorkspaceId, way: 'row' | 'now'): Promise<'NOT_SIGNED_IN' | 'PROVIDER_DOWN' | undefined> {
    const isStillHere = (): boolean => !this.server.isSignedOut && this.#place.ws === ws;
    if (await this.#lines.isThere(way, isStillHere)) return undefined;
    return this.server.isSignedOut ? 'NOT_SIGNED_IN' : 'PROVIDER_DOWN';
  }

  async read(command: CommandId, input: unknown): Promise<CommandAnswer> {
    const { ws } = this.#place;
    const code = await this.#stopped(ws, 'now');
    return code ? failed(code) : this.#settled(this.server.ask(ws, this.#me.id, command, input));
  }

  /** What has a key. Messages and changes wait for the line in the order they were pressed, and the rest is refused without one. */
  async press(message: Keyed): Promise<CommandAnswer> {
    const { ws } = this.#place;
    const way = wayOf(message);
    const code = await (way === 'row' ? this.#row(() => this.#stopped(ws, way)) : this.#stopped(ws, way));
    if (code) return failed(code);
    this.sent.push(message);
    if (message.type === 'run_command') return this.#run(ws, message);
    return message.type === 'decide_approval' ? this.#decide(ws, message) : DONE;
  }

  async #run(ws: WorkspaceId, { command, input, idempotencyKey }: Extract<Keyed, { type: 'run_command' }>) {
    const answer = await this.#settled(this.server.ask(ws, this.#me.id, command, input));
    if (answer.kind === 'waiting')
      this.emit({ type: 'approval_required', approvalId: answer.approvalId, ...this.#stored() });
    this.emit({ type: 'command_answer', idempotencyKey, answer });
    return answer;
  }

  #decide(ws: WorkspaceId, message: Extract<Keyed, { type: 'decide_approval' }>): CommandAnswer {
    const decided = this.server.decide(ws, this.#me.id, message);
    if (!decided.ok) {
      const { detail: _, ...error } = decided.error;
      return { kind: 'failed', error };
    }
    const { approvalId } = message;
    if (decided.value !== 'pending')
      this.emit({ type: 'approval_closed', approvalId, status: decided.value, ...this.#stored() });
    return DONE;
  }

  #settled(answer: CommandAnswer | 'never'): Promise<CommandAnswer> {
    return answer === 'never' ? new Promise(() => {}) : Promise.resolve(answer);
  }

  /** What has no key is never kept. Only which windows are open is told again when the line is back. */
  #tell(message: Keyless): CommandAnswer {
    if (message.type === 'resume') return DONE;
    const isOut = this.#place.line === 'online';
    if (isOut) this.sent.push(message);
    else if (!WATCHES.includes(message.type)) return failed('PROVIDER_DOWN');
    else void this.#stopped(this.#place.ws, 'row').then((code) => code ?? this.sent.push(message));
    return DONE;
  }

  /** Rejects with the error itself, as the real client does: who pressed has to hear it, and not only whoever listens. */
  readonly send = async (message: Sendable): Promise<void> => {
    const answer = await this.#answerTo(message);
    if (answer.kind === 'failed') throw answer.error;
  };
  async #answerTo(message: Sendable): Promise<CommandAnswer> {
    if (this.server.isSignedOut) return failed('NOT_SIGNED_IN');
    return isKeyless(message) ? this.#tell(message) : this.press({ ...message, idempotencyKey: this.key() } as Keyed);
  }

  /** What goes over a route of its own: nothing is queued for it. */
  async route<T>(make: () => CommandAnswer<T>): Promise<CommandAnswer<T>> {
    if (this.server.isSignedOut) return failed('NOT_SIGNED_IN');
    return this.#place.line === 'offline' ? failed('PROVIDER_DOWN') : make();
  }

  /** The device is emptied first. Without a line the session itself still stands, and that's said. */
  readonly signOut = async (): Promise<void> => {
    const wasOffline = this.#place.line === 'offline';
    this.server.isSignedOut = true;
    this.#me = NOBODY;
    this.news.end();
    this.reads.end();
    this.#move({ ws: NOWHERE, line: 'offline' });
    if (wasOffline) throw failed('PROVIDER_DOWN').error;
  };
}

const routesOf = (desk: Desk): Pick<Client, 'upload' | 'write' | 'connect'> => {
  let uploads = 0;
  return {
    upload: (file, name, progress) =>
      desk.route(() => {
        if (file.size > MOST_BYTES) return failed('BAD_INPUT');
        uploads += 1;
        progress?.(1);
        const ref: Ref = `item://library/file/upload_${uploads}`;
        return { kind: 'done', output: { ref, name, type: file.type, bytes: file.size } };
      }),
    write: (sound) =>
      desk.route(() => (sound.size === 0 ? failed('BAD_INPUT') : { kind: 'done', output: { text: 'fake words' } })),
    connect: (provider) =>
      desk.route(() => ({ kind: 'done', output: { url: `https://sign-in.example.invalid/${provider}` } })),
  };
};

/** The client of contracts/protocol/client.ts in front of a world, for the tests of screens. Each call makes one of its own. */
export const fakeClient = (world: LanternWorld, options: FakeClientOptions = {}): FakeClient => {
  const desk = new Desk(world, options);
  const press: Ground['press'] = (command, input) => {
    const idempotencyKey = desk.key();
    return { key: idempotencyKey, answer: desk.press({ type: 'run_command', command, input, idempotencyKey }) };
  };
  const ground: Ground = {
    news: desk.news,
    reads: desk.reads,
    client: desk,
    press,
    me: desk.me,
    place: desk.place,
    onPlace: desk.onPlace,
    switchTo: desk.switchTo,
    open: desk.open,
  };
  return {
    read: (command, input) => desk.read(command, input) as ReturnType<Client['read']>,
    run: (command, input) => press(command, input).answer as ReturnType<Client['run']>,
    ...routesOf(desk),
    ...makeHooks(ground),
    send: desk.send,
    signOut: desk.signOut,
    on: (listener) => desk.news.on(listener),
    emit: desk.emit,
    setLine: desk.setLine,
    setWorld: (next) => desk.server.setWorld(next),
    answer: (command, how) => {
      desk.server.give(command, how);
      desk.reads.again((asked) => asked.command === command);
    },
    sent: desk.sent,
    opened: desk.opened,
  };
};
