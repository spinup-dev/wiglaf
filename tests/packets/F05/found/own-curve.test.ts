// transition-colors without a time or a curve beside it takes Tailwind's own: 150 ms on cubic-bezier(0.4, 0, 0.2, 1), a curve that motion.json
// doesn't have. Nothing says so: movementFaults lets the class through. Either web.css gives it ours, or the search finds it.
import { expect, it } from 'vitest';
import { fileWith, lookWith } from '../built.ts';
import { classesOf } from './made.ts';

it.each(['transition-colors', 'transition-opacity', 'transition'])(
  "%s alone doesn't move on Tailwind's curve",
  async (name) => {
    const isFound = await lookWith('movementFaults')({
      'packages/blocks/tasks/web/row.tsx': fileWith(`export const Row = () => <p className="${name}" />;`),
    });
    const css = await classesOf('web', [name]);
    expect(isFound.length > 0 || !css.includes('cubic-bezier(0.4, 0, 0.2, 1)')).toBe(true);
  },
);
