import { expect, it } from 'vitest';
import { brokenShapes } from './shape-compare.ts';

const text = { type: 'string' };
const number = { type: 'number' };
const tuple = (...prefixItems: unknown[]) => ({ type: 'array', prefixItems });

it.each([
  ['a position that is gone', tuple(text, number), tuple(text), 'is shorter'],
  ['a new position', tuple(text), tuple(text, number), 'now restricts prefixItems'],
  ['positions that changed places', tuple(text, number), tuple(number, text), '/prefixItems/0/type changed'],
])('names %s in a tuple', (_, last, now, said) => {
  expect(brokenShapes(last, now).join('\n')).toContain(said);
});

it('finds nothing in a tuple that stayed the same', () => {
  expect(brokenShapes(tuple(text, number), tuple(text, number))).toEqual([]);
});
