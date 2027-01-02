import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { compile, doorOf, PROTOCOL, protocol, SIDES } from '../built.ts';

type Field = { const?: string; uniqueItems?: boolean; anyOf?: unknown[] };
type Command = { properties: Record<string, Field>; required: string[] };
type Release = Record<'server' | 'client', { ClientCommand: { anyOf: Command[] } }>;

const release = async () => structuredClone((await protocol('jsonSchema'))()) as Release;

const find = (commands: Command[], type: string): Command => {
  const command = commands.find((item) => item.properties.type?.const === type);
  if (!command) throw new Error(`Missing command ${type}`);
  return command;
};

const field = (command: Command, name: string): Field => {
  const found = command.properties[name];
  if (!found) throw new Error(`Missing ${name} in ${command.properties.type?.const ?? 'a command'}`);
  return found;
};

// COD-15, shape-compare.ts:91. Older clients can send a name twice in a turn.
it('reports a ban on repeated mentions', async () => {
  const next = await release();
  field(find(next.server.ClientCommand.anyOf, 'send_turn'), 'mentions').uniqueItems = true;
  expect((await protocol('brokenShapes'))(await release(), next).join('\n')).toContain('mentions');
});

// COD-15, shape-compare.ts:53. Both answers still work, so the release should go through.
it('accepts reordered answer alternatives', async () => {
  const next = await release();
  const answer = field(find(next.server.ClientCommand.anyOf, 'answer_question'), 'answer');
  expect(answer.anyOf).toHaveLength(2);
  answer.anyOf?.reverse();
  expect((await protocol('brokenShapes'))(await release(), next)).toEqual([]);
});

it('round-trips a null choice to clear an earlier selection', async () => {
  const message = { type: 'pick_choice', screenId: 's', partId: 'p', itemId: 'i', option: null, idempotencyKey: 'k' };
  const schemas = await protocol('schemas');
  for (const side of SIDES) {
    expect(schemas[side].ClientCommand.safeParse(JSON.parse(JSON.stringify(message))).data).toEqual(message);
  }
});

it('requires input even when null is a valid value', async () => {
  const command = { type: 'run_command', command: 'plugin.read', idempotencyKey: 'key' };
  const schemas = await protocol('schemas');
  const shapes = await release();
  for (const side of SIDES) {
    expect(find(shapes[side].ClientCommand.anyOf, command.type).required).toContain('input');
    expect(schemas[side].ClientCommand.safeParse(command).success).toBe(false);
    expect(schemas[side].ClientCommand.safeParse({ ...command, input: null }).success).toBe(true);
  }
});

it('distinguishes absent mentions from null', async () => {
  const turn = { type: 'send_turn', text: '', idempotencyKey: 'k' };
  const server = (await protocol('schemas')).server.ClientCommand;
  expect(server.safeParse(turn).success).toBe(true);
  expect(server.safeParse({ ...turn, mentions: null }).success).toBe(false);
});

it('sorts integer-like keys lexically inside nested lists', async () => {
  expect((await protocol('canonicalize'))({ a: [[{ 2: true, 10: false }]] })).toBe('{"a":[[{"10":false,"2":true}]]}');
});

it('hashes decomposed Unicode and negative zero as exact UTF-8', async () => {
  const hash = await protocol('argsHash');
  const bytes = '["क","1",{"😀":[0,"e\u0301"]}]';
  expect(await hash('क', '1', { '😀': [-0, 'e\u0301'] })).toBe(createHash('sha256').update(bytes).digest('hex'));
});

it('rejects a hand id as a live actor run id', () => {
  const ids = `import type { ActorKey, WorkspaceId, HandId, RunId } from '${doorOf(PROTOCOL)}';
declare const ws: WorkspaceId, hand: HandId, run: RunId;`;
  const result = compile({
    good: `${ids} export const key: ActorKey = ['live', ws, run]; void hand;`,
    bad: `${ids} export const key: ActorKey = ['live', ws, hand]; void run;`,
  });
  expect(result.good).toEqual([]);
  expect(result.bad.join('\n')).toContain('HandId');
}, 30000);
