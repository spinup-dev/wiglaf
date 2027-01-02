// The fake client and the real one, each with something behind it that a test can play in the same words. Screens are tested with the fake alone,
// so it may show them nothing that the real one doesn't.
import { act } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  type ClientNeeds,
  ClientProvider,
  createClient,
  useCommand,
  useConnection,
  useRead,
  useWire,
} from '../../client/index.ts';
import type {
  Approval,
  Client,
  ClientCommand,
  CommandAnswer,
  CommandId,
  Hooks,
  ServerEvent,
  StoredEvent,
  TaskId,
  UserId,
  WorkspaceId,
} from '../../protocol/src/index.ts';
import { decideCard } from '../src/cards.ts';
import { fakeClient } from '../src/client/fake-client.ts';
import { plainCard } from '../src/client/plain-card.ts';
import { makeLanternWorld } from '../world/index.ts';

/** The two workspaces of the person, by the names that packages/client gives them. */
export const LANTERN = 'ws-lantern' as WorkspaceId;
export const HOME = 'ws-home' as WorkspaceId;

export type Line = 'online' | 'offline' | 'behind';
type News = StoredEvent extends infer E ? (E extends unknown ? Omit<E, 'seq' | 'at'> : never) : never;
type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
export interface Stage {
  client: Pick<Client, 'read' | 'run' | 'send' | 'signOut' | 'on'>;
  hooks: Hooks;
  wrapper?: (props: { children: ReactNode }) => ReactNode;
  /** What the server gives for one command from now on. */
  answer(command: CommandId, answer: CommandAnswer | 'never'): void;
  say(event: News): Promise<void>;
  line(line: Line): Promise<void>;
  /** Until nothing moves any more. */
  rest(): Promise<void>;
  /** The names of what reached the server, without the reads. */
  went(): string[];
}

const world = makeLanternWorld();
export const CARD: Approval = plainCard({
  n: 1,
  command: 'library.remove',
  input: { ref: 'item://docs/doc/1' },
  by: 'user' as UserId,
  at: world.workspace.at,
});
export const DONE: CommandAnswer = { kind: 'done', output: undefined };
export const refused = (code: 'INTERNAL' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'CONFLICT'): CommandAnswer => ({
  kind: 'failed',
  error: { code },
});
const READS: readonly string[] = ['contacts.find', 'tasks.get'];
export const nameOf = (message: ClientCommand): string =>
  message.type === 'run_command' ? message.command : message.type === 'send_turn' ? message.text : message.type;
const isWrite = (message: ClientCommand): boolean => 'idempotencyKey' in message && !READS.includes(nameOf(message));

/** Everything that needs no clock goes on. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) await new Promise((go) => setImmediate(go));
};

const fakeStage = async (): Promise<Stage> => {
  const at = (id: WorkspaceId) => ({ ...world, approvals: [CARD], workspace: { ...world.workspace, id } });
  const client = fakeClient(at(LANTERN), { others: [at(HOME)] });
  const answers = new Map<CommandId, CommandAnswer | 'never'>();
  let seq = 0;
  return {
    client,
    hooks: client,
    // Said to the fake once: each time it asks again by itself, for tests that want that, and no server does.
    answer: (command, answer) => {
      const isNew = !answers.has(command);
      answers.set(command, answer);
      if (isNew) client.answer(command, () => answers.get(command) as never);
    },
    say: async (event) => {
      seq += 1;
      await act(async () => client.emit({ ...event, seq, at: 1 } as ServerEvent));
    },
    line: (line) => act(async () => client.setLine(line)),
    rest: () => act(settle),
    went: () => client.sent.filter(isWrite).map(nameOf),
  };
};

/** The device, the line and the server of packages/client/test/fakes.ts. Only a test may reach into another package, so each hands them in. */
export interface PlayedDevice {
  needs: ClientNeeds;
  server: {
    seq: number;
    isUp: boolean;
    answer: (message: Keyed) => CommandAnswer | 'lost' | Promise<CommandAnswer | 'lost'>;
    readonly heard: readonly ClientCommand[];
    readonly line: { say(event: object): void; end(): void };
    fall(): void;
  };
  network: { say(isOnline: boolean): void };
  clock: { pass(ms: number): Promise<void> };
}

const realStage = async (device: PlayedDevice): Promise<Stage> => {
  const { server, network, clock } = device;
  const answers = new Map<string, CommandAnswer | 'never'>();
  let card = CARD;
  const decide = (message: Extract<ClientCommand, { type: 'decide_approval' }>): CommandAnswer => {
    const decided = decideCard(message.approvalId === card.id ? card : undefined, message, world.workspace.at);
    if (!decided.ok) return { kind: 'failed', error: { code: decided.error.code } };
    card = { ...card, status: decided.value };
    return DONE;
  };
  server.answer = (message) => {
    if (message.type === 'decide_approval') return decide(message);
    const answer = message.type === 'run_command' ? (answers.get(message.command) ?? DONE) : DONE;
    return answer === 'never' ? new Promise(() => {}) : answer;
  };
  const made = await createClient(device.needs);
  if (!made.ok) throw new Error(made.error.code);
  await settle();
  const client = made.value;
  let isBreaking = false;
  const rest = (ms = 1_000) => act(() => (isBreaking ? settle() : clock.pass(ms)));
  return {
    client,
    hooks: { useRead, useCommand, useWire, useConnection },
    wrapper: ({ children }) => <ClientProvider client={client}>{children}</ClientProvider>,
    answer: (command, answer) => answers.set(command, answer),
    say: async (event) => {
      server.seq += 1;
      server.line.say({ ...event, seq: server.seq, at: 1 });
      await rest();
    },
    line: async (line) => {
      isBreaking = line === 'behind';
      server.isUp = line !== 'offline';
      await act(async () => {
        if (line === 'behind') server.line.end();
        else if (line === 'offline') server.fall();
        if (line !== 'behind') network.say(line === 'online');
        await settle();
      });
      await rest(60_000);
    },
    rest: () => rest(),
    went: () => server.heard.filter(isWrite).map(nameOf),
  };
};

export const people = (...names: string[]): CommandAnswer => ({
  kind: 'done',
  output: names.map((name) => ({ ref: `item://contacts/person/${name}`, name })),
});
export const FIND = { words: 'kiran' };
export const TASK = 'task-1' as TaskId;
export const SET_DONE = { taskId: TASK, done: true };
export const REMOVE = { ref: 'item://docs/doc/1' } as const;
export const CHANGED: News = { type: 'changed', event: 'contacts.changed', ref: 'item://contacts/person/1' };
export const yes = {
  type: 'decide_approval',
  approvalId: CARD.id,
  decision: 'approve',
  argsHash: CARD.argsHash,
} as const;

/** What became of it, without waiting for it. */
export const fateOf = (work: Promise<unknown>): { is: unknown } => {
  const fate: { is: unknown } = { is: 'open' };
  work.then(
    (value) => Object.assign(fate, { is: value ?? 'there' }),
    (error: unknown) => Object.assign(fate, { is: error }),
  );
  return fate;
};
/** A state without what differs by design: the function, and the minute of each one's own clock. */
export const bare = ({ at, again, run, undo, ...state }: Record<string, unknown>) => ({
  ...state,
  ...(at === undefined ? {} : { at: typeof at }),
  ...(undo === undefined ? {} : { undo: typeof undo }),
});

/** Runs each case twice. */
export const bothClients = (makeDevice: () => PlayedDevice) =>
  [
    ['the fake client', fakeStage],
    ['the real client', () => realStage(makeDevice())],
  ] as const;
