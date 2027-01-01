// A person picks dark or light in Settings, and data-theme says which. The colors follow it. But where look.mjs shows two names, the skill
// building-screens says to write dark:, and dark: follows only the setting of the computer. So with dark picked on a light computer
// (or light on a dark one) Helpers, Settings, RecordsBoard and Extension get the color of the other theme.
import { expect, it } from 'vitest';
import { classesOf } from './made.ts';

it('dark: follows data-theme, and the computer only when nothing is picked', async () => {
  const css = await classesOf('web', ['dark:bg-amber-tint']);
  const from = css.indexOf('@layer utilities {');
  const rule = css.slice(from, css.indexOf('\n}\n', from));
  expect(rule).toContain('.dark\\:bg-amber-tint');
  expect(rule).toContain('data-theme');
});
