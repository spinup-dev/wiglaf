import { expect, it } from 'vitest';
import { z } from 'zod';
import { type Side, schemas } from './schemas.ts';
import { record } from './schemas-record.ts';

const SIDES: readonly Side[] = ['server', 'client'];
const words = record(z.string());

it.each([
  '{"a":"1","__proto__":"2","b":"3"}',
  '{"1":"a","__proto__":"b","constructor":"c","toString":"d"}',
  '{}',
])('gives back %s as it came', (sent) => {
  expect(JSON.stringify(words.parse(JSON.parse(sent)))).toBe(sent);
});

it.each([null, [], 'text', new Map(), new Date(0), undefined])('refuses %s', (value) => {
  expect(record().safeParse(value).success).toBe(false);
});

it('says where each wrong value is, however deep', () => {
  const nested = record(record(z.number()));
  const said = nested.safeParse(JSON.parse('{"a":{"b":"x"},"__proto__":{"__proto__":"y"}}'));
  expect(said.error?.issues.map(({ path }) => path)).toEqual([
    ['a', 'b'],
    ['__proto__', '__proto__'],
  ]);
});

it('takes out of a value what its type does not know, as for any other key', () => {
  const parsed = record(z.object({ a: z.number() })).parse(JSON.parse('{"__proto__":{"a":1,"extra":2}}'));
  expect(JSON.stringify(parsed)).toBe('{"__proto__":{"a":1}}');
});

it('pollutes no prototype, and leaves the message that came in alone', () => {
  const sent = JSON.parse('{"__proto__":{"planted":1},"a":{}}') as object;
  const parsed = record(record()).parse(sent);
  expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
  expect(Object.hasOwn(parsed, '__proto__')).toBe(true);
  expect('planted' in parsed).toBe(false);
  expect('planted' in {}).toBe(false);
  expect(JSON.stringify(sent)).toBe('{"__proto__":{"planted":1},"a":{}}');
});

it('does not take a key from the prototype of what came in', () => {
  const sent = Object.assign(Object.create({ inherited: 'x' }) as object, { a: 'b' });
  expect(JSON.stringify(words.parse(sent))).toBe('{"a":"b"}');
});

it('waits for a check that takes time, and keeps the key', async () => {
  const slow = record(z.string().refine(async (word) => word !== 'bad'));
  const sent = '{"__proto__":"good","a":"b"}';
  expect(JSON.stringify(await slow.parseAsync(JSON.parse(sent)))).toBe(sent);
  expect((await slow.safeParseAsync(JSON.parse('{"__proto__":"bad"}'))).error?.issues[0]?.path).toEqual(['__proto__']);
});

it('stays the same record once it is refined, described or optional', () => {
  const sent = '{"__proto__":"x"}';
  const shape = z.toJSONSchema(z.record(z.string(), z.string()));
  for (const made of [words.refine(() => true), words.describe('words'), words.optional()]) {
    expect(JSON.stringify(made.parse(JSON.parse(sent)))).toBe(sent);
    expect(made.safeParse(JSON.parse('{"__proto__":5}')).success).toBe(false);
    expect(z.toJSONSchema(made)).toMatchObject(shape);
  }
});

// SPEC 5.2 makes the OpenAPI from these schemas, so Zod has to be able to convert each of them.
it.each(SIDES)('lets Zod convert the input of every command, on the %s', (side) => {
  const failed = Object.entries(schemas[side].commands).flatMap(([id, { input }]) => {
    try {
      z.toJSONSchema(input, { io: 'input' });
      return [];
    } catch (error) {
      return [`${id}: ${String(error)}`];
    }
  });
  expect(failed).toEqual([]);
});

it('says in JSON Schema that a slide node needs its id', () => {
  const text = JSON.stringify(z.toJSONSchema(schemas.server.commands['slides.change'].input, { io: 'input' }));
  expect(text).toContain('"properties":{"id":{"type":"string"}},"required":["id"]');
});
