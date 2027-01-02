import { expect, it } from 'vitest';
import type { CommandId } from '../../../../contracts/protocol/commands.ts';
import { compile, doorOf, PROTOCOL, protocol, SIDES, schemaOf } from '../built.ts';

// A record whose values have a type still goes through z.record, which passes over a key named __proto__ without a word:
// the value under it is neither kept nor looked at. The open records were mended in schemas-kit.ts, these weren't.

const runUpdated = (words: string): unknown =>
  JSON.parse(`{"type":"run_updated","seq":1,"at":1,"run":{"id":"r","helperId":"h","taskId":"t","state":"working",
    "line":{"say":"Reads {__proto__}","with":${words}},"stepsDone":0,"stepsTotal":1,"viewKind":"steps","spentUsd":0,"capUsd":1}}`);

// WIR-3, run_updated in wire.ts and Line in ids.ts: each type round-trips.
it.each(SIDES)('round-trips a word named __proto__ in the line of a run, on the %s', async (side) => {
  const sent = runUpdated('{"__proto__":"Nisha","n":4}');
  const parsed = (await schemaOf(side, 'ServerEvent')).safeParse(sent);
  expect(parsed.success).toBe(true);
  const { run } = parsed.data as { run: { line: { with: object } } };
  expect(JSON.stringify(run.line.with)).toBe('{"__proto__":"Nisha","n":4}');
});

// WIR-3: a changed field fails. The type and the exported JSON Schema both refuse this value.
it.each(SIDES)('refuses a wrong value under __proto__ in the line of a run, on the %s', async (side) => {
  const schema = await schemaOf(side, 'ServerEvent');
  expect(schema.safeParse(runUpdated('{"name":{"planted":1}}')).success).toBe(false);
  expect(schema.safeParse(runUpdated('{"__proto__":{"planted":1}}')).success).toBe(false);
});

const screen = (queries: string, picks: string): string =>
  `{"id":"s","catalog":"parts@1","why":"opened","title":"t","queries":${queries},"parts":[],"chips":[],"madeFrom":[],"picks":${picks},"privacy":"public","madeBy":"rules","madeAt":1,"kept":false}`;
const COMMANDS: [id: CommandId, half: 'input' | 'output', what: string, sent: string][] = [
  ['browser.submit', 'input', 'fields', '{"on":"o","what":"w","fields":{"__proto__":"v","a":"b"}}'],
  ['records.import', 'input', 'map', '{"baseId":"b","table":"t","from":"item://files/file/f","map":{"__proto__":"v"}}'],
  ['company.set_directory', 'input', 'groupRoles', '{"on":true,"groupRoles":{"__proto__":"admin","a":"member"}}'],
  ['designs.get', 'output', 'tokens', '{"title":"t","hash":"h","frames":[],"tokens":{"__proto__":"v"}}'],
  ['screens.get', 'output', 'queries', screen('{"__proto__":{"command":"tasks.list","args":{}}}', '{}')],
  ['screens.get', 'output', 'picks', screen('{}', '{"__proto__":{"i":1}}')],
  ['screens.get', 'output', 'picks of one part', screen('{}', '{"p":{"__proto__":true}}')],
];

// contracts/protocol/README.md: each schema and its type agree. What the gate, the card and the hash see must be what was sent.
it.each(COMMANDS)('keeps a key named __proto__ in %s, %s: %s', async (id, half, _, sent) => {
  const schemas = await protocol('schemas');
  for (const side of SIDES) {
    const parsed = schemas[side].commands[id][half].safeParse(JSON.parse(sent));
    expect(parsed.success).toBe(true);
    expect(JSON.stringify(parsed.data)).toBe(sent);
  }
});

it('has a type that takes the key __proto__, and looks at its value', () => {
  const file = (value: string): string => `import type { InputOf } from '${doorOf(PROTOCOL)}';
export const x: InputOf<'browser.submit'> = { on: 'o', what: 'w', fields: { ['__proto__']: ${value} } };`;
  const said = compile({ good: file("'v'"), bad: file('5') });
  expect(said.good).toEqual([]);
  expect(said.bad).toHaveLength(1);
});
