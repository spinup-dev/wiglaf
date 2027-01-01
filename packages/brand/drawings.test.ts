import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { figure, mark, svgText, type Trade } from './index.ts';

const drawn = (name: string): string =>
  readFileSync(new URL(`../../design/brand/${name}.svg`, import.meta.url), 'utf8');
/** One spelling for a color, a number and a fill. */
const spelled = (value: string): string => {
  if (value.startsWith('url(')) return 'url';
  if (/^-?\.?\d/.test(value)) return String(Number(value));
  const upper = value.startsWith('#') ? value.toUpperCase() : value;
  return upper === '#FFF' ? '#FFFFFF' : upper;
};
const attributes = (at: string): string[] =>
  [...at.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value = '']) => `${name}=${spelled(value)}`).sort();
/** Every shape of a drawing, in order. */
const shapes = (svg: string): string[] =>
  [
    ...svg
      .replace(/<defs>[\s\S]*?<\/defs>|<clipPath[\s\S]*?<\/clipPath>/g, '')
      .matchAll(/<(path|circle|ellipse|rect) ([^>]*?)\/>/g),
  ].map(([, tag, at = '']) => `${tag} ${attributes(at).join(' ')}`);

const LOOKS = { here: {}, not_looking: { shut: true } } as const;
const TRADES: Trade[] = ['wiglaf', 'web', 'code', 'numbers', 'writing', 'people'];
test.each(
  TRADES.flatMap((trade) => (Object.keys(LOOKS) as (keyof typeof LOOKS)[]).map((look) => [trade, look] as const)),
)('the %s figure, %s, is the one in design/brand', (trade, look) => {
  const made = svgText(figure({ trade, size: 256, theme: 'dark', ...LOOKS[look] }));
  const given = drawn(`helper-${trade}-${look}`);
  // The mouth is a mood, and moods differ from place to place.
  const face = (svg: string) => shapes(svg).filter((s) => !/d=M(20|28) 49\.5q|cy=51 /.test(s));
  expect(face(made)).toEqual(face(given));
});
test('the mark is the one in design/brand', () => {
  const made = svgText(mark({ ink: '#1F0B06', ground: '#FF6B4A', shield: '#FFFFFF' }));
  expect(shapes(made)).toEqual(shapes(drawn('mark-on-coral')));
});
test('a small figure has no shield', () => {
  const layers = (size: number) => figure({ trade: 'web', size, theme: 'light' }).shapes.map((s) => s.layer);
  expect(layers(28)).not.toContain('shield');
  expect(layers(40)).toContain('shield');
});
