import { readFileSync } from 'node:fs';
import { compile } from 'tailwindcss';
import { expect, test } from 'vitest';

const here = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
const tailwind = readFileSync(new URL('./node_modules/tailwindcss/index.css', import.meta.url), 'utf8');
/** What Tailwind itself makes of these classes, with our file on top of its own. */
const styles = async (...classes: string[]): Promise<string> => {
  const made = await compile(`${tailwind}\n${here('./web.css')}`);
  const all = made.build(classes);
  return all.slice(all.indexOf('@layer utilities'));
};

test('a number in a class is a pixel', async () => {
  const css = await styles('h-36', 'gap-7', 'px-14');
  expect(css).toContain('height: calc(var(--spacing) * 36)');
  expect(here('./web.css')).toContain('--spacing: 1px;');
});
test('colors, corners and text are ours', async () => {
  const css = await styles(
    'bg-fill-strong',
    'text-ink-quiet',
    'border-sky-edge',
    'rounded-button',
    'text-ui',
    'shadow-lift',
  );
  for (const part of [
    'var(--fill-strong)',
    'var(--ink-quiet)',
    'var(--sky-edge)',
    'border-radius: 8px',
    'font-size: var(--text-ui)',
    'var(--lift)',
  ])
    expect(css).toContain(part);
});
test("Tailwind's own colors, corners and sizes do nothing", async () => {
  const css = await styles('bg-red-500', 'text-slate-400', 'rounded-3xl', 'text-2xl', 'shadow-xl', 'ease-in-out');
  for (const part of ['.bg-red', '.text-slate', '.rounded-3xl', '.text-2xl', '.shadow-xl'])
    expect(css).not.toContain(part);
});
test('movement has classes too', async () => {
  const css = await styles('time-page', 'ease-arrive', 'animate-turn');
  for (const part of [
    'transition-duration: var(--time-page)',
    'var(--ease-arrive)',
    'var(--animate-turn)',
  ])
    expect(css).toContain(part);
});
test('the ring of the focus is drawn with shadows, beside a shadow that was there', async () => {
  const css = await styles('focus-ring');
  for (const part of [
    '--tw-ring-offset-shadow: 0 0 0 2px var(--pane);',
    '--tw-ring-shadow: 0 0 0 4px var(--ink);',
    'outline-style: none;',
  ])
    expect(css).toContain(part);
  const listOf = (of: string) => [...(/box-shadow: (.*);/.exec(of)?.[1] ?? '').matchAll(/--tw-[\w-]+/g)].map(String);
  expect(listOf(css)).toHaveLength(5);
  expect(listOf(css)).toEqual(listOf(await styles('shadow-rest')));
});
test('with the colors of the system, where a shadow is gone, the ring is an outline', async () => {
  const [, forced = ''] = (await styles('focus-ring')).split('@media (forced-colors: active)');
  expect(forced).toContain('outline: 2px solid transparent;');
  expect(forced).toContain('outline-offset: 2px;');
});
test('a line of text is as high as its font, and several lines say how high they are', async () => {
  expect(await styles('text-ui')).toContain('var(--text-ui--line-height)');
  expect(here('./web.css')).toContain('--text-ui--line-height: normal;');
  expect(await styles('leading-140')).toContain('line-height: var(--leading-140)');
});
test("what's picked has a line of 1.5 px on every side there is, on the web and the phone", async () => {
  const css = await styles('border-picked', 'border-t-picked', 'border-s-picked', 'border-ink');
  for (const part of ['border-width: 1.5px', 'border-top-width: 1.5px', 'border-inline-start-width: 1.5px'])
    expect(css).toContain(part);
  expect(here('./phone.css')).toContain('--border-width-picked: 1.5px;');
});
test('the page changes at our two widths, and at no other', async () => {
  const css = await styles('max-side:hidden', 'max-narrow:hidden', 'md:hidden');
  expect(css).toContain('@media (width < 1190px)');
  expect(css).toContain('@media (width < 760px)');
  expect(css).not.toContain('md\\:hidden');
});
test('dark: asks the computer only when no theme is picked', async () => {
  const css = await styles('dark:bg-fill');
  const [byHand = '', byComputer = ''] = css.split('@media (prefers-color-scheme: dark)');
  expect(byHand).toContain(":where([data-theme='dark'], [data-theme='dark'] *)");
  expect(byComputer).toContain(':where(:root:not([data-theme]), :root:not([data-theme]) *)');
});
test('a change with no time of its own takes ours', async () => {
  const css = await styles('transition-colors');
  expect(css).toContain('var(--ease-press)');
  expect(css).toContain('var(--time-leave)');
});
