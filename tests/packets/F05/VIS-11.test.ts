// VIS-11: a control can be told from its ground. From the tokens alone: each resting control, chip and empty step on each ground it may stand on
// differs from it by 1.25 to 1, or has a line that does by 3 to 1. Nothing has to be built for this: the numbers are in design/tokens.json.
// What is drawn with which color, and on what, comes from the drawings in design/parts and design/screens.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE } from './built.ts';

type Names = Record<string, string>;
type Hue = { base: string; onDark: Names; onLight: Names };
const tokens = JSON.parse(readFileSync(join(HERE, 'design/tokens.json'), 'utf8')) as {
  themes: { dark: Names; light: Names };
  hues: Record<string, Hue>;
};
const THEMES = ['dark', 'light'] as const;
type Theme = (typeof THEMES)[number];
const FILL = 1.25;
const LINE = 3;

/** 'fillStrong' is a color of the theme, 'coral' a hue itself, 'sky.tint' one of its tints. */
const colorOf = (name: string, theme: Theme): string => {
  const [hue = '', tint] = name.split('.');
  const of = tokens.hues[hue];
  const color = of ? (tint ? of[theme === 'dark' ? 'onDark' : 'onLight'][tint] : of.base) : tokens.themes[theme][name];
  if (!color) throw new Error(`tokens.json has no "${name}" in ${theme}`);
  return color;
};
/** How much light a color gives, as WCAG 2.2 counts it. */
const lightOf = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (one: string, two: string): number => {
  const [dark = 0, bright = 0] = [lightOf(one), lightOf(two)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
};

type Thing = { what: string; fill?: string; line?: string; on: string[] };
const HUES = ['coral', 'sky', 'mint', 'amber', 'pink', 'violet', 'own'];
const THINGS: Thing[] = [
  { what: 'a button', fill: 'fillStrong', on: ['pane', 'panel', 'composer', 'approval', 'raised'] },
  { what: 'a button on the open ground', fill: 'here', line: 'hereLine', on: ['background'] },
  { what: 'a button in a strong box', fill: 'panel', line: 'line', on: ['fillStrong'] },
  { what: 'the main button', fill: 'ink', on: ['background', 'pane', 'panel', 'composer', 'raised'] },
  { what: 'the yes', fill: 'coral', on: ['background', 'pane', 'panel', 'approval'] },
  { what: 'a field', fill: 'fill', line: 'line', on: ['page', 'pane'] },
  { what: 'the box you write in', fill: 'composer', line: 'line', on: ['page', 'pane', 'panel'] },
  { what: 'the ground of Segments', fill: 'fill', on: ['page', 'pane', 'panel'] },
  { what: 'a switch that is off', fill: 'fillStrong', line: 'line', on: ['page', 'pane', 'panel', 'raised'] },
  { what: 'an empty check', line: 'inkQuiet', on: ['page', 'pane', 'panel'] },
  { what: 'a chip', fill: 'fillStrong', on: ['page', 'pane', 'panel', 'composer'] },
  ...HUES.map((hue) => ({ what: `a chip in ${hue}`, fill: `${hue}.tint`, on: ['pane', 'panel'] })),
  { what: 'an empty step in a bar', fill: 'fillStrong', on: ['page', 'pane', 'panel'] },
  { what: 'an empty step in a list', line: 'lineStrong', on: ['page', 'pane', 'panel'] },
];
/** Nothing when it can be told from its ground, and otherwise both numbers. */
const faultOf = ({ fill, line }: Thing, ground: string, theme: Theme): string | undefined => {
  const own = fill ? contrast(colorOf(fill, theme), colorOf(ground, theme)) : 1;
  const edge = line ? contrast(colorOf(line, theme), colorOf(ground, theme)) : 1;
  return own >= FILL || edge >= LINE
    ? undefined
    : `on ${ground}, ${theme}: ${own.toFixed(2)} to 1, and its line ${line ? `${edge.toFixed(2)} to 1` : "isn't there"}`;
};

describe('VIS-11', () => {
  it.each(THINGS)('$what', (thing) => {
    const faults = THEMES.flatMap((theme) => thing.on.map((ground) => faultOf(thing, ground, theme)));
    expect(faults.filter(Boolean)).toEqual([]);
  });
});
describe('VIS-11, the sum itself', () => {
  it.each([
    ['#FFFFFF', '#000000', 21],
    ['#777777', '#FFFFFF', 4.48],
    ['#FFFFFF', '#777777', 4.48],
    ['#2C2F37', '#2C2F37', 1],
  ])('%s and %s', (one, two, wanted) => {
    expect(contrast(one, two)).toBeCloseTo(wanted, 2);
  });
  it('finds a thing that is too near to its ground, and one whose line is too faint', () => {
    expect(faultOf({ what: 'planted', fill: 'panel', on: [] }, 'pane', 'dark')).toContain('on pane, dark');
    expect(faultOf({ what: 'planted', fill: 'panel', line: 'line', on: [] }, 'pane', 'dark')).toContain('its line');
    expect(faultOf({ what: 'planted', fill: 'panel', line: 'inkQuiet', on: [] }, 'pane', 'dark')).toBeUndefined();
  });
});
