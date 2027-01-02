import { expect, it } from 'vitest';
import { type Side, schemas } from './schemas.ts';
import { record } from './schemas-kit.ts';

const SIDES: readonly Side[] = ['server', 'client'];
const OPEN = '{"__proto__":{"x":1},"on":2}';

it.each(SIDES)('keeps a key named __proto__ in the values of a record, on the %s', (side) => {
  const sent = `{"baseId":"b","table":"t","values":${OPEN}}`;
  const parsed = schemas[side].commands['records.add'].input.parse(JSON.parse(sent));
  expect(JSON.stringify(parsed)).toBe(sent);
});

it.each(SIDES)('does not take an id that a slide node only inherits, on the %s', (side) => {
  const sent = '{"ref":"item://slides/slide/s","ops":[{"op":"put","slideId":"s","node":{"__proto__":{"id":"n"}}}]}';
  expect(schemas[side].commands['slides.change'].input.safeParse(JSON.parse(sent)).success).toBe(false);
});

it.each([null, [], 'text', new Map(), new Date(0), undefined])('refuses %s as an open record', (value) => {
  expect(record().safeParse(value).success).toBe(false);
});
