// Most buttons press a command that gives nothing back. JSON drops a field that holds undefined, so its answer arrives without an `output`.
import { expect, it } from 'vitest';
import { z } from 'zod';
import type { CommandId } from './commands.ts';
import { jsonSchema } from './json-schema.ts';
import { type Side, schemas } from './schemas.ts';
import type { ServerEvent } from './wire.ts';

const SIDES: readonly Side[] = ['server', 'client'];
const IDS = Object.keys(schemas.server.commands) as CommandId[];
const overTheLine = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
const answered = (output: unknown): ServerEvent => ({
  type: 'command_answer',
  idempotencyKey: 'k',
  answer: { kind: 'done', output },
});

const givesNothing = (id: CommandId): boolean => {
  const { output } = schemas.server.commands[id];
  return output.safeParse(undefined).success && !output.safeParse({}).success;
};
const SILENT = IDS.filter(givesNothing);

it('knows the commands that give nothing', () => {
  expect(SILENT).toEqual(expect.arrayContaining(['tasks.dismiss', 'mail.set_done', 'commands.undo']));
  expect(SILENT).not.toContain('tools.invoke');
});

it.each(SIDES.flatMap((side) => SILENT.map((id) => [id, side] as const)))(
  'reads the answer of %s, on the %s',
  (id, side) => {
    const read = schemas[side].ServerEvent.parse(overTheLine(answered(undefined)));
    if (read.type !== 'command_answer' || read.answer.kind !== 'done') throw new Error('It reads as another message');
    expect(read.answer.output).toBeUndefined();
    expect(schemas[side].commands[id].output.parse(read.answer.output)).toBeUndefined();
    expect(overTheLine(read)).toEqual(overTheLine(answered(undefined)));
  },
);

it.each(SIDES)('keeps what a command did give, null too, on the %s', (side) => {
  for (const output of [null, 0, '', false, [], { rows: [] }]) {
    expect(schemas[side].ServerEvent.parse(overTheLine(answered(output)))).toEqual(answered(output));
  }
});

it.each(SIDES)('still asks for everything else in an answer, on the %s', (side) => {
  const schema = schemas[side].ServerEvent;
  const wrong = [{}, { output: null }, { kind: 'waiting' }, { kind: 'failed' }, { kind: 'finished' }];
  for (const answer of wrong) expect(schema.safeParse({ ...answered(null), answer }).success).toBe(false);
  expect(schema.safeParse({ type: 'command_answer', answer: { kind: 'done' } }).success).toBe(false);
});

it('refuses a field that nobody knows beside an absent output, on the server', () => {
  const answer = { kind: 'done', outptu: 1 };
  expect(schemas.server.ServerEvent.safeParse({ ...answered(null), answer }).success).toBe(false);
});

it.each(SIDES)('reads what a tab answers to a click, which is nothing, on the %s', (side) => {
  const body = { type: 'tab_answer', value: undefined, covered: 0 };
  expect(schemas[side].FromExtension.parse(overTheLine(body))).toEqual({ type: 'tab_answer', covered: 0 });
});

// SPEC 5.2 makes the OpenAPI from these schemas.
it.each(SIDES)('lets Zod convert the output of every command, on the %s', (side) => {
  for (const id of IDS) {
    for (const io of ['input', 'output'] as const) {
      const made = z.toJSONSchema(schemas[side].commands[id].output, { io });
      expect(made.not !== undefined, id).toBe(SILENT.includes(id));
    }
  }
});

it('says in JSON Schema that the output of such a command is never there', () => {
  const answer = z.object({ kind: z.literal('done'), output: schemas.server.commands['tasks.dismiss'].output });
  expect(z.toJSONSchema(answer)).toMatchObject({ properties: { output: { not: {} } }, required: ['kind'] });
  expect(answer.safeParse({ kind: 'done' }).success).toBe(true);
});

it('asks for no output in the shapes of a release', () => {
  const text = JSON.stringify(jsonSchema());
  expect(text).toContain('"properties":{"kind":{"type":"string","const":"done"},"output":{}},"required":["kind"]');
  expect(text).not.toContain('"required":["kind","output"]');
});
