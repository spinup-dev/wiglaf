import {
  type Client,
  type ClientCommand,
  COMMANDS,
  type CommandAnswer,
  type CommandId,
  type Ref,
  type ServerEvent,
  type UserId,
  type WorkspaceId,
} from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../../world/index.ts';
import { type Ground, makeHooks } from './hooks.ts';
import { meOf } from './me.ts';
import { News } from './news.ts';
import { Reads } from './reads.ts';
import { FakeServer, failed } from './server.ts';
import type { FakeClient, FakeClientOptions, Line } from './types.ts';

type Sendable = Parameters<Client['send']>[0];
const MOST_BYTES = 30 * 1024 * 1024;

/** One person in front of one or more worlds. Everything happens at once, and nothing leaves. */
class Desk {
  readonly sent: ClientCommand[] = [];
  readonly opened: Ref[] = [];
  readonly news: News;
  readonly reads: Reads;
  readonly server: FakeServer;
  readonly #me: ReturnType<typeof meOf>;
  readonly #moves = new Set<() => void>();
  #place: { ws: WorkspaceId; line: Line };
  #keys = 0;
  #seq = 0;

  constructor(world: LanternWorld, { others = [], me, line = 'online' }: FakeClientOptions) {
    this.server = new FakeServer([world, ...others]);
    this.#me = meOf([world, ...others], me);
    this.#place = { ws: world.workspace.id, line };
    this.news = new News(line);
    this.reads = new Reads(({ ws, command, input }) => {
      const at = this.server.worldOf(ws)?.workspace.at ?? 0;
      return { answer: this.server.ask(ws, this.by, command, input), at };
    }, line);
  }

  get by(): UserId {
    return this.#me.id;
  }

  readonly me = () => this.#me;
  readonly place = () => this.#place;
  readonly onPlace = (listener: () => void): (() => void) => {
    this.#moves.add(listener);
    return () => {
      this.#moves.delete(listener);
    };
  };

  #move(place: Partial<{ ws: WorkspaceId; line: Line }>): void {
    this.#place = { ...this.#place, ...place };
    for (const listener of [...this.#moves]) listener();
  }

  readonly switchTo = (ws: WorkspaceId): void => {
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
    this.news.setLine(line);
    this.reads.setLine(line);
  };

  key(): string {
    this.#keys += 1;
    return `press-${this.#keys}`;
  }

  #stored(): { seq: number; at: number } {
    this.#seq += 1;
    return { seq: this.#seq, at: this.server.worldOf(this.#place.ws)?.workspace.at ?? 0 };
  }

  async read(command: CommandId, input: unknown): Promise<CommandAnswer> {
    if (this.news.line === 'offline') return failed('PROVIDER_DOWN');
    return this.#settled(this.server.ask(this.#place.ws, this.by, command, input));
  }

  /** Something that asks for a yes never waits for the line: the person may not mean it any more when it's back. */
  async run(command: CommandId, input: unknown, idempotencyKey = this.key()): Promise<CommandAnswer> {
    const { ws } = this.#place;
    if (COMMANDS[command].risk === 'consequential' && this.news.line === 'offline') return failed('PROVIDER_DOWN');
    await this.news.whenThere();
    this.sent.push({ type: 'run_command', command, input, idempotencyKey });
    const answer = await this.#settled(this.server.ask(ws, this.by, command, input));
    if (answer.kind === 'waiting')
      this.emit({ type: 'approval_required', approvalId: answer.approvalId, ...this.#stored() });
    return answer;
  }

  #settled(answer: CommandAnswer | 'never'): Promise<CommandAnswer> {
    return answer === 'never' ? new Promise(() => {}) : Promise.resolve(answer);
  }

  readonly send = async (command: Sendable): Promise<void> => {
    const idempotencyKey = this.key();
    await this.news.whenThere();
    if (command.type === 'run_command') {
      const answer = await this.run(command.command as CommandId, command.input, idempotencyKey);
      this.emit({ type: 'command_answer', idempotencyKey, answer });
      return;
    }
    this.sent.push({ ...command, idempotencyKey } as ClientCommand);
    if (command.type !== 'decide_approval') return;
    const decided = this.server.decide(this.#place.ws, this.by, command);
    if (!decided.ok) this.emit({ type: 'error', code: decided.error.code, ...this.#stored() });
    else if (decided.value !== 'pending') {
      this.emit({ type: 'approval_closed', approvalId: command.approvalId, status: decided.value, ...this.#stored() });
    }
  };

  /** What goes over a route of its own: nothing is queued for it. */
  async route<T>(make: () => CommandAnswer<T>): Promise<CommandAnswer<T>> {
    if (this.server.isSignedOut) return failed('NOT_SIGNED_IN');
    return this.news.line === 'offline' ? failed('PROVIDER_DOWN') : make();
  }
}

const routesOf = (desk: Desk): Pick<Client, 'upload' | 'write' | 'connect' | 'signOut'> => {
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
    signOut: async () => {
      desk.server.isSignedOut = true;
      desk.reads.again(() => true);
    },
  };
};

/** The client of contracts/protocol/client.ts in front of a world, for the tests of screens. Each call makes one of its own. */
export const fakeClient = (world: LanternWorld, options: FakeClientOptions = {}): FakeClient => {
  const desk = new Desk(world, options);
  const ground: Ground = {
    news: desk.news,
    reads: desk.reads,
    client: desk,
    press: (command, input) => {
      const key = desk.key();
      return { key, answer: desk.run(command, input, key) };
    },
    me: desk.me,
    place: desk.place,
    onPlace: desk.onPlace,
    switchTo: desk.switchTo,
    open: desk.open,
  };
  const client: Pick<Client, 'read' | 'run'> = {
    read: (command, input) => desk.read(command, input) as ReturnType<Client['read']>,
    run: (command, input) => desk.run(command, input) as ReturnType<Client['run']>,
  };
  return {
    ...client,
    ...routesOf(desk),
    ...makeHooks(ground),
    send: desk.send,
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
