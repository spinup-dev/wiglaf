import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { make } from './gen.ts';
import { type MovementName, movements, transition } from './index.ts';

const inRepo = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
// The files on disk are the ones the whole app is drawn with, so they're what the makers have to give.
const FILES = ['web.css', 'phone.css', 'generated.ts', 'web/generated.ts', 'phone/generated.ts'];
test.each(['design/tokens.css', ...FILES.map((name) => `packages/tokens/${name}`)])(
  '%s is what gen.ts makes',
  (path) => {
    expect(make()[path]).toBe(inRepo(path));
  },
);

type Raw = {
  el: string;
  prop: string;
  from: unknown;
  to: unknown;
  at: number;
  for: number;
  ease: string;
  each?: number;
};
const file = JSON.parse(inRepo('design/motion.json')) as {
  curves: Record<string, number[]>;
  motions: { id: string; tracks: Raw[] }[];
};
const nameOf = (id: string) => id.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()) as MovementName;
const PLACE = 3;
/** The changes of one property of one part as motion.json has them, in the order in which they begin. */
const wanted = (tracks: Raw[], { el, prop }: Raw) =>
  tracks
    .filter((track) => track.el === el && track.prop === prop)
    .sort((a, b) => a.at - b.at)
    .map(({ from, to, at, for: duration, ease, each = 0 }) => ({
      ...{ from, to, duration },
      delay: at + (el.endsWith('*') ? PLACE * each : 0),
      ease: file.curves[ease],
    }));
test.each(file.motions)('transition() gives the numbers of $id', ({ id, tracks }) => {
  for (const track of tracks) {
    const all = wanted(tracks, track);
    const part = track.el.replace('*', String(PLACE));
    expect(all.map((_, nth) => transition(nameOf(id), part, track.prop, nth))).toEqual(all);
  }
});
test('a part, a property or a number that is not there is an error', () => {
  const [name] = Object.keys(movements) as [MovementName];
  expect(() => transition(name, 'nobody', 'opacity')).toThrow(/no change number 1 of opacity on nobody/);
  expect(() => transition('button', 'button', 'scale', 2)).toThrow(/number 3/);
  // word7 belongs to word*, and a name without a number doesn't.
  expect(() => transition('answerComes', 'word', 'opacity')).toThrow();
  expect(() => transition('answerComes', 'other3', 'opacity')).toThrow();
});

test('the whole suffix of a numbered part determines its delay', () => {
  const word = (part: string) => transition('answerComes', part, 'opacity').delay;
  expect(word('word12')).toBe(word('word0') + 12 * (word('word1') - word('word0')));
  for (const part of ['word-1', 'word2a', 'word1a2', 'word*']) expect(() => word(part)).toThrow();
});
