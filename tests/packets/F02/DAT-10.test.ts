// DAT-10: ids are typed, so a task id can't be passed as a turn id.
import { describe, expect, it } from 'vitest';
import { compile, doorOf, PROTOCOL } from './built.ts';

/** Each pair is the same line twice, with the right id and with another one. Only the second may fail. */
const PAIRS = {
  'a task id for a turn id': ['stop(turn);', 'stop(task);'],
  'a task id for a turn id, inside a message': [
    "export const a: ClientCommand = { type: 'abort_turn', turnId: turn, idempotencyKey: 'k' };",
    "export const a: ClientCommand = { type: 'abort_turn', turnId: task, idempotencyKey: 'k' };",
  ],
  "an agent's id for its workspace's, in the key of an actor": [
    "export const a: ActorKey = ['agent', workspace, agent];",
    "export const a: ActorKey = ['agent', agent, workspace];",
  ],
  'a plain text for an id': ['stop(turn);', "stop('01JQ3M8Z5T00000000000000T1');"],
} as const;
type Pair = keyof typeof PAIRS;
const NAMES = Object.keys(PAIRS) as Pair[];

const START = (
  door: string,
): string => `import type { ActorKey, AgentId, ClientCommand, TaskId, TurnId, WorkspaceId } from '${door}';
declare const turn: TurnId;
declare const task: TaskId;
declare const agent: AgentId;
declare const workspace: WorkspaceId;
declare function stop(id: TurnId): void;
export type Used = [ActorKey, ClientCommand, typeof turn, typeof task, typeof agent, typeof workspace, typeof stop];
`;
const PLANTED_AT = START('').split('\n').length;

let said: Record<string, string[]> | undefined;
/** All of them at once, since starting the compiler takes longer than reading a file. */
const compiled = (): Record<string, string[]> => {
  const start = START(doorOf(PROTOCOL));
  const files = NAMES.flatMap((name, i) => [
    [`right${i}`, `${start}${PAIRS[name][0]}\n`],
    [`wrong${i}`, `${start}${PAIRS[name][1]}\n`],
  ]);
  said ??= compile(Object.fromEntries(files) as Record<string, string>);
  return said;
};

describe('DAT-10', () => {
  it.each(NAMES)('refuses %s', (name) => {
    const i = NAMES.indexOf(name);
    const { [`right${i}`]: right, [`wrong${i}`]: wrong } = compiled();
    expect(right).toEqual([]);
    expect(wrong).toHaveLength(1);
    // 2322: this can't be given to that name. 2345: nor to that argument.
    expect(wrong?.[0]).toMatch(new RegExp(`^wrong${i}\\.ts\\(${PLANTED_AT},\\d+\\): error TS(2322|2345):`));
  });
});
