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

test.each([33, 34])('the mouth moves aside for the shield at size %i', (size) => {
  const face = { trade: 'web', theme: 'light', size } as const;
  const smiling = figure({ ...face, mood: 'smile' });
  const surprised = figure({ ...face, mood: 'oh' });
  const shield = size === 34;
  expect(smiling.shapes.some((s) => s.layer === 'shield')).toBe(shield);
  expect(smiling.shapes.find((s) => s.layer === 'mouth')?.at.d).toBe(
    shield ? 'M20 49.5q4 3.6 8 0' : 'M28 49.5q4 3.6 8 0',
  );
  expect(surprised.shapes.find((s) => s.layer === 'mouth')).toEqual({
    tag: 'ellipse',
    layer: 'mouth',
    at: {
      cx: shield ? 24 : 32,
      cy: 51,
      rx: 2.4,
      ry: 2.8,
      fill: surprised.shapes.find((s) => s.layer === 'eyes')?.at.fill,
    },
  });
});

test('each helmet uses its own clip path and gradient', () => {
  const drawing = figure({ trade: 'web', size: 40, theme: 'dark' });
  const svg = svgText(drawing, 'row$$1');
  expect(svg).toContain(`<clipPath id="row$$1-clip"><path d="${drawing.clip}"/></clipPath>`);
  expect(svg.match(/<g clip-path="url\(#row\$\$1-clip\)">/g)).toHaveLength(4);
  expect(svg).toContain('fill="url(#row$$1-body)"');
});
