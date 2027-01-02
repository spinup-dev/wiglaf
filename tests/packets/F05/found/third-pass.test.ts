// A third look at packages/tokens and packages/brand: defaults that Tailwind still gives away, the phone's
// Hindi font, promises in the READMEs, and the drawings and motion against the mockups and the icon packages.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { figure, svgText, type Trade } from '@app/brand';
import * as tokens from '@app/tokens';
import { describe, expect, it } from 'vitest';
import { HERE } from '../built.ts';
import { classesOf, textOf, unknownOf } from './made.ts';

const TRADES: Trade[] = ['wiglaf', 'web', 'code', 'numbers', 'writing', 'people'];
const STATES = ['dark', 'light'] as const;

describe("Tailwind's own letter spacing, line heights and container widths", () => {
  const LEAKS = [
    'tracking-tight',
    'tracking-wide',
    'tracking-widest',
    'leading-tight',
    'leading-snug',
    'leading-relaxed',
    'leading-loose',
    'max-w-md',
    'w-lg',
  ];
  it.each(['web', 'phone'] as const)('are switched off on the %s', async (place) => {
    expect((await unknownOf(place, LEAKS)).sort()).toEqual([...LEAKS].sort());
  });
});

describe('the phone and Hindi', () => {
  it('names the Noto font from tokens, as the PhoneHindi mockup does', async () => {
    const css = await classesOf('phone', ['font-sans', 'font-indic']);
    expect(css).toContain(tokens.fonts.indic);
  });
});

describe('the READMEs say what the packages give', () => {
  it('the tokens README names only exports the package has', () => {
    const line = textOf('packages/tokens/README.md')
      .split('\n')
      .find((text) => text.includes('from `@app/tokens`'));
    const named = [...(line ?? '').matchAll(/`([a-z]+)`/g)].map((match) => match[1] ?? '');
    expect(named.filter((name) => !Object.hasOwn(tokens, name))).toEqual([]);
  });
  it('the figure example of the brand README has every field the type asks for', () => {
    const call = /figure\(\{([^}]*)\}\)/.exec(textOf('packages/brand/README.md'))?.[1] ?? '';
    const themeRequired = /\btheme: 'light' \| 'dark';/.test(textOf('packages/brand/domain/figure.ts'));
    expect(!themeRequired || /\btheme\s*:/.test(call)).toBe(true);
  });
});

const spelled = (name: string, value: string): string => {
  if (value.startsWith('url(')) return 'url';
  if (name !== 'd' && /^-?\.?\d/.test(value)) return String(Number(value));
  if (value.startsWith('#')) return value.toUpperCase() === '#FFF' ? '#FFFFFF' : value.toUpperCase();
  return value;
};
const shapesOf = (svg: string): string[] =>
  [
    ...svg
      .replace(/<defs>[\s\S]*?<\/defs>|<clipPath[\s\S]*?<\/clipPath>/g, '')
      .matchAll(/<(path|circle|ellipse|rect) ([^>]*?)\/>/g),
  ].map(([, tag = '', at = '']) => {
    const fields = [...at.matchAll(/([\w-]+)="([^"]*)"/g)].map(
      ([, name = '', value = '']) => `${name}=${spelled(name, value)}`,
    );
    return `${tag} ${fields.sort().join(' ')}`;
  });

const figureOf = (name: string, theme: 'light' | 'dark'): Parameters<typeof figure>[0] | undefined => {
  const parts = name.split(', ');
  const trade = parts[0];
  if (!TRADES.includes(trade as Trade)) return undefined;
  const options: Parameters<typeof figure>[0] = {
    trade: trade as Trade,
    size: 256,
    theme,
    shield: parts.includes('shield'),
  };
  if (parts.includes('shut')) options.shut = true;
  if (parts.includes('smile')) options.mood = 'smile';
  if (parts.includes('oh')) options.mood = 'oh';
  const look = parts.find((part) => part.startsWith('look '));
  if (look) options.look = look.slice(5).split(' ').map(Number) as [number, number];
  return options;
};

type DrawnFigure = { name: string; options: Parameters<typeof figure>[0]; data: string };
const figuresIn = (theme: 'light' | 'dark', dir: string, file: string): DrawnFigure[] => {
  const html = readFileSync(join(HERE, `design/screens/${dir}/${theme}/${file}`), 'utf8');
  return [...html.matchAll(/data-figure="([^"]+)"[^>]*src="data:image\/svg\+xml;base64,([^"]+)"/g)].flatMap(
    ([, name = '', data = '']) => {
      const options = figureOf(name, theme);
      return options ? [{ name: `${dir}/${theme}/${file}: ${name}`, options, data }] : [];
    },
  );
};
const allDrawnFigures = (): DrawnFigure[] =>
  STATES.flatMap((theme) =>
    ['web', 'phone'].flatMap((dir) =>
      readdirSync(join(HERE, `design/screens/${dir}/${theme}`))
        .filter((file) => file.endsWith('.html'))
        // The locked phone is the system's screen: its card has a ground color of its own.
        .filter((file) => file !== 'PhoneLock.html')
        .flatMap((file) => figuresIn(theme, dir, file)),
    ),
  );
const isDrawnRight = ({ options, data }: DrawnFigure): boolean =>
  JSON.stringify(shapesOf(Buffer.from(data, 'base64').toString())) ===
  JSON.stringify(shapesOf(svgText(figure(options))));

it('every figure drawn in the app screens is what figure() draws', () => {
  const drawn = allDrawnFigures();
  expect(drawn.length).toBeGreaterThan(300);
  expect(drawn.filter((one) => !isDrawnRight(one)).map((one) => one.name)).toEqual([]);
});

const FIGURE_CASES = TRADES.flatMap((trade) =>
  STATES.flatMap((theme) =>
    [undefined, 'smile', 'oh'].flatMap((mood) =>
      [false, true].map((shut) => ({
        trade,
        size: 40,
        theme,
        shut,
        ...(mood ? { mood: mood as 'smile' | 'oh' } : {}),
      })),
    ),
  ),
);
it('every figure keeps its shapes and attributes to itself', () => {
  for (const options of FIGURE_CASES) {
    const before = JSON.stringify(figure(options));
    const drawn = figure(options);
    for (const shape of drawn.shapes) for (const key of Object.keys(shape.at)) shape.at[key] = '#000000';
    expect(JSON.stringify(figure(options))).toBe(before);
  }
});

it('every icon import of the web and the phone is in its MingCute package', () => {
  for (const [gen, folder] of [
    ['packages/tokens/web/generated.ts', 'packages/tokens/node_modules/@mingcute/react/dist/styles/core-filled'],
    [
      'packages/tokens/phone/generated.ts',
      'packages/tokens/node_modules/@mingcute/react-native/dist/styles/core-filled',
    ],
  ] as const) {
    const icons = [...textOf(gen).matchAll(/from '@mingcute\/(?:react|react-native)\/core-filled\/([\w-]+)'/g)].map(
      (match) => match[1] ?? '',
    );
    expect(icons.length).toBeGreaterThan(90);
    expect(
      icons.filter((icon) => !existsSync(join(HERE, folder, `${icon}.js`))),
      gen,
    ).toEqual([]);
  }
});

it('the phone compiles the classes of the parts it draws', async () => {
  const classes = [
    'bg-panel',
    'text-ink-quiet',
    'border-sky-edge',
    'rounded-panel',
    'text-ui',
    'leading-140',
    'shadow-rest',
    'shadow-lift',
    'border-picked',
    'border-s-picked',
    'focus-ring',
  ];
  expect(await unknownOf('phone', classes)).toEqual([]);
});
