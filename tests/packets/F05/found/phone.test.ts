// The README of packages/tokens says of the phone: "The same classes, from phone.css", and "Tailwind's own colors, corners and text sizes are
// switched off". Neither holds there.
import { expect, it } from 'vitest';
import { classesOf, unknownOf } from './made.ts';

// node build/look.mjs Panel --phone prints shadow-rest. gen.ts leaves both shadows out of phone.css.
it('the shadows of the drawings are classes on the phone', async () => {
  expect(await unknownOf('phone', ['shadow-rest', 'shadow-lift'])).toEqual([]);
});
// VIS-2: a size of 24 px, a color or a corner that no token has. styleFaults doesn't find them either, since they look like classes of ours.
it("Tailwind's own colors, sizes and corners do nothing on the phone", async () => {
  const names = ['bg-red-500', 'text-2xl', 'rounded-3xl'];
  expect((await unknownOf('phone', names)).sort()).toEqual(names.sort());
  expect(await classesOf('phone', ['text-ui'])).toContain('.text-ui');
});
