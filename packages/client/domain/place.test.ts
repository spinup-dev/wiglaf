import { expect, it } from 'vitest';
import { finish, type Place, take } from './place.ts';

type One = { seq: number };
const at = (last: number, ...held: number[]): Place<One> => ({ last, held: held.map((seq) => ({ seq })) });
const seqs = (events: readonly One[]): number[] => events.map(({ seq }) => seq);

it('gives the next one at once', () => {
  expect(take(at(3), { seq: 4 })).toEqual({ place: at(4), give: [{ seq: 4 }] });
});

it('passes over what it gave, and what it holds already', () => {
  for (const seq of [1, 3]) expect(take(at(3), { seq })).toEqual({ place: at(3), give: [] });
  expect(take(at(3, 6), { seq: 6 })).toEqual({ place: at(3, 6), give: [] });
});

it('holds what comes too early, and gives it in order once the hole is filled', () => {
  const early = take(take(at(3), { seq: 7 }).place, { seq: 5 });
  expect(early).toEqual({ place: at(3, 5, 7), give: [] });
  const filled = take(early.place, { seq: 4 });
  expect(filled).toEqual({ place: at(5, 7), give: [{ seq: 4 }, { seq: 5 }] });
  expect(take(filled.place, { seq: 6 })).toEqual({ place: at(7), give: [{ seq: 6 }, { seq: 7 }] });
});

it('waits no longer for a number once the server has said everything', () => {
  const done = finish(at(3, 6, 8), 7);
  expect(seqs(done.give)).toEqual([6, 8]);
  expect(done.place).toEqual(at(8));
  expect(finish(at(3), 9).place).toEqual(at(9));
  expect(finish(at(9), 3).place).toEqual(at(9));
});

it('loses none and doubles none, in whatever order they come', () => {
  const mixed = [5, 2, 2, 9, 1, 3, 7, 8, 4, 1, 6, 9];
  let place = at(0);
  const given: number[] = [];
  for (const seq of mixed) {
    const step = take(place, { seq });
    place = step.place;
    given.push(...seqs(step.give));
  }
  expect(given).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});
