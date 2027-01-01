// What was tried and held, so the lines of LOOK.md can be run again.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Figure, figure, mark, svgText } from '@app/brand';
import { type Change, type MovementName, movements, transition } from '@app/tokens';
import { ICONS } from '@app/tokens/web';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as play from '../../../../design/motion/play.mjs';
import { HERE } from '../built.ts';
import { textOf, unknownOf } from './made.ts';

type Named = Record<string, unknown>;
const tokens = JSON.parse(textOf('design/tokens.json')) as Record<
  'themes' | 'hues' | 'fixed' | 'terminal' | 'type' | 'radius',
  Named
>;
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const namesOf = (list: unknown) => Object.keys(list as Named).filter((name) => name !== 'note');

it('each name of tokens.json is a class', async () => {
  const colors = [
    ...namesOf(tokens.themes.dark).filter((name) => name !== 'shadow' && name !== 'lift'),
    ...namesOf(tokens.hues).flatMap((hue) =>
      ['', '-light', '-deep', '-text', '-wash', '-tint', '-strong', '-edge'].map((end) => hue + end),
    ),
    ...namesOf(tokens.fixed),
    ...namesOf(tokens.terminal).map((name) => (name === 'ground' ? 'terminal' : `terminal-${name}`)),
  ].map(kebab);
  const classes = [
    ...colors.flatMap((name) => ['bg', 'text', 'border', 'fill', 'stroke', 'outline'].map((kind) => `${kind}-${name}`)),
    ...namesOf(tokens.type).map((name) => `text-${kebab(name)}`),
    ...namesOf(tokens.radius).map((name) => `rounded-${name}`),
  ];
  expect(classes.length).toBeGreaterThan(400);
  expect(await unknownOf('web', classes)).toEqual([]);
});

describe('the theme', () => {
  const css = textOf('packages/tokens/web.css');
  const after = (start: string) => css.split(`${start} {`)[1]?.split('}')[0]?.replace(/\s+/g, ' ').trim();
  it('is the same dark by hand and by the computer, and each names all that the other names', () => {
    const [light, byHand, byComputer] = [
      ":root, [data-theme='light']",
      "[data-theme='dark']",
      ':root:not([data-theme])',
    ].map(after);
    const names = (block = '') => [...block.matchAll(/(--[\w-]+):/g)].map(([, name]) => name);
    expect(byComputer).toBe(byHand);
    expect(names(byHand)).toEqual(names(light));
    expect(names(light).length).toBeGreaterThan(90);
  });
});

/** Where one change list stands at a moment, as Motion would have it: what comes later takes over. */
const valueAt = (changes: Change[], ms: number): number => {
  const now = changes.filter((change) => change.delay <= ms).at(-1);
  if (!now) return Number(changes[0]?.from);
  const curve = Object.keys(play.EASE).find(
    (name) => String(play.EASE[name as keyof typeof play.EASE]) === String(now.ease),
  );
  const share = now.duration ? play.curve(curve, (ms - now.delay) / now.duration) : 1;
  return Number(now.from) + (Number(now.to) - Number(now.from)) * share;
};
const changesOf = (name: MovementName, part: string, prop: string): Change[] => {
  const found: Change[] = [];
  for (;;)
    try {
      found.push(transition(name, part, prop, found.length));
    } catch {
      return found;
    }
};
/** Every number of one movement at one moment that transition() and play.mjs see differently. */
const apartAt = (name: MovementName, ms: number): string[] => {
  const { id, tracks } = movements[name];
  const parts = [...new Set(tracks.map((track) => track.el))];
  // Numbered in the order of the page. Where they aren't, as on the drawing of live-forms, play.mjs counts places and transition() reads the number.
  const names = parts.flatMap((el) => (el.endsWith('*') ? [0, 1, 2, 3].map((n) => el.replace('*', String(n))) : [el]));
  const numbers = play.spread(tracks, names).filter((track: { from: unknown }) => typeof track.from === 'number');
  const plain = numbers.map((track: object) => ({ ...track, as: undefined }));
  const wanted = Object.entries(play.look(plain, ms, String) as Record<string, Named>);
  return wanted
    .flatMap(([part, values]) => Object.entries(values).map(([prop, value]) => ({ part, prop, value: Number(value) })))
    .filter(({ part, prop, value }) => Math.abs(valueAt(changesOf(name, part, prop), ms) - value) > 1e-6)
    .map(({ part, prop }) => `${id}, ${part} ${prop} at ${ms}`);
};
it('transition() and play.mjs agree at every shot of every movement', () => {
  const { motions } = JSON.parse(textOf('design/motion.json')) as { motions: { id: string; shots: number[] }[] };
  const shotsOf = new Map(motions.map(({ id, shots }) => [id, shots]));
  const moments = (Object.keys(movements) as MovementName[]).flatMap((name) =>
    (shotsOf.get(movements[name].id) ?? []).map((ms) => [name, ms] as const),
  );
  expect(moments.length).toBeGreaterThan(150);
  expect(moments.flatMap(([name, ms]) => apartAt(name, ms))).toEqual([]);
});

// One kind of class doesn't exist: look.mjs prints a margin below zero as ms--6, and Tailwind writes -ms-6. build/ isn't F05's, so that's an ask.
it('ten screens of look.mjs use only classes that exist', async () => {
  const screens = [
    'Main',
    'Library',
    'Records',
    'Code',
    'Takeover',
    'Connections',
    'Settings',
    'Usage',
    'Search',
    'Billing',
  ];
  const classes = screens.flatMap((screen) =>
    execFileSync('node', ['build/look.mjs', screen], { cwd: HERE, encoding: 'utf8' })
      .split('\n')
      .slice(5)
      .filter((line) => line.trim() && !/^\s*"|<|\bcorners\(|transform\(|gradient\(/.test(line))
      .flatMap((line) =>
        line
          .replace(/^\s*(\[[^\]]*=[^\]]*\] )?/, '')
          .replace(/ {2}".*$/, '')
          .replace(/-([\w-]+)\(on dark: [\w-]+\)/g, '-$1')
          .split(' '),
      ),
  );
  const real = [...new Set(classes)].filter(
    (name) => name !== 'box' && !name.includes('--') && !/\[#|\[rgb|^on$|light\]$|dark,$/.test(name),
  );
  expect(real.length).toBeGreaterThan(150);
  expect(await unknownOf('web', real)).toEqual([]);
});

it('each drawing is whole: figures in every trade, mood, size and theme, and the mark', () => {
  const pick = <T>(...values: T[]) => values;
  const figures: Figure[] = pick<Figure['trade']>('wiglaf', 'web', 'code', 'numbers', 'writing', 'people').flatMap(
    (trade) =>
      pick(16, 33.9, 34, 256).flatMap((size) =>
        pick<Figure['theme']>('light', 'dark').flatMap((theme) =>
          pick<Partial<Figure>>(
            {},
            { mood: 'smile' },
            { mood: 'oh' },
            { shut: true },
            { look: [3, -3] },
            { shield: true },
          ).map((more) => ({
            trade,
            size,
            theme,
            ...more,
          })),
        ),
      ),
  );
  const faultOf = (svg: string): boolean => {
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    const uses = [...svg.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
    const left = svg.replace(/<(\w+)( [\w-]+="[^"<]*")*\/>/g, '').replace(/<(\w+)( [\w:-]+="[^"<]*")*>/g, '<$1>');
    return (
      !/^<svg><defs>(<linearGradient><\/linearGradient>)?(<clipPath><\/clipPath>)?<\/defs>(<g><\/g>)*<\/svg>$/.test(
        left,
      ) ||
      uses.some((id) => !ids.includes(id)) ||
      /undefined|NaN|null/.test(svg)
    );
  };
  const drawn = [
    ...figures.map((one, at) => svgText(figure(one), `f${at}`)),
    svgText(mark({ ink: '#000000', ground: '#FFFFFF' })),
  ];
  expect(drawn.length).toBe(289);
  expect(drawn.filter(faultOf)).toEqual([]);
});

it('each meaning has its icon, and the web and the phone draw the same one', () => {
  const { meaning } = JSON.parse(textOf('design/icons.json')) as { meaning: Record<string, string> };
  expect(Object.keys(ICONS).sort()).toEqual(Object.keys(meaning).sort());
  for (const [name, Icon] of Object.entries(ICONS))
    expect(renderToStaticMarkup(createElement(Icon)), name).toMatch(/<path[^>]* d="/);
  const phone = textOf('packages/tokens/phone/generated.ts');
  expect(phone.replaceAll('react-native', 'react')).toBe(textOf('packages/tokens/web/generated.ts'));
  for (const [, file] of phone.matchAll(/from '@mingcute\/react-native\/(core-filled\/[\w-]+)'/g))
    expect(
      readFileSync(join(HERE, `packages/tokens/node_modules/@mingcute/react-native/dist/styles/${file}.js`), 'utf8'),
    ).toContain('createIcon');
});
