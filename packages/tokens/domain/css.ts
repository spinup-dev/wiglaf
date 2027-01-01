import { kebab, type MotionFile, real, type TextStyle, type Theme, type Tokens } from './shapes.ts';

const HEAD = '/* Made from design/tokens.json and design/motion.json by pnpm gen. Change it there. */';
const THEMES: Theme[] = ['light', 'dark'];

/** Every color of one theme: [name, value]. */
export const colorsOf = (tokens: Tokens, theme: Theme): [string, string][] => [
  ...Object.entries(tokens.themes[theme]).map(([name, value]): [string, string] => [kebab(name), value]),
  ...Object.entries(tokens.hues).flatMap(([name, hue]): [string, string][] => [
    [name, hue.base],
    [`${name}-light`, hue.light],
    [`${name}-deep`, hue.dark],
    [`${name}-text`, theme === 'dark' ? hue.light : hue.textOnLight],
    ...Object.entries(theme === 'dark' ? hue.onDark : hue.onLight).map(([tint, value]): [string, string] => [
      `${name}-${tint}`,
      value,
    ]),
  ]),
  ...real<string>(tokens.fixed).map(([name, value]): [string, string] => [kebab(name), value]),
  ...real<string>(tokens.terminal).map(([name, value]): [string, string] => [
    name === 'ground' ? 'terminal' : `terminal-${name}`,
    value,
  ]),
  ...tokens.people.colors.map((value, at): [string, string] => [`person-${at + 1}`, value]),
];
const isShadow = (name: string): boolean => name === 'shadow' || name === 'lift';
const variables = (tokens: Tokens, theme: Theme, indent: string): string =>
  [
    `${indent}color-scheme: ${theme};`,
    ...colorsOf(tokens, theme).map(([name, value]) => `${indent}--${name}: ${value};`),
  ].join('\n');
const clock = (motion: MotionFile): string =>
  [
    ...Object.entries(motion.times).map(([name, ms]) => `  --time-${name}: ${ms}ms;`),
    ...Object.entries(motion.curves).map(([name, points]) => `  --ease-${name}: cubic-bezier(${points.join(', ')});`),
  ].join('\n');

/** The plain variables, which the mockups and the movements name too: design/tokens.css. */
export const variablesCss = (tokens: Tokens, motion: MotionFile): string =>
  `${HEAD}
:root, [data-theme='light'] {
${variables(tokens, 'light', '  ')}
}
[data-theme='dark'] {
${variables(tokens, 'dark', '  ')}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
${variables(tokens, 'dark', '    ')}
  }
}
:root {
${clock(motion)}
}
`;

const typeNames = (tokens: Tokens): string[] =>
  real<TextStyle>(tokens.type as Record<string, TextStyle | string>).map(([name]) => name);
/** A text of one line has the font's own height, as on the drawings. One of several lines says its height: leading-140 is 1.4 times the letters. */
const heightLines = (tokens: Tokens, least = 0): string[] =>
  tokens.lineHeights.values.map((height) => `  --leading-${height}: ${Math.max(least, height / 100)};`);
const textLines = (tokens: Tokens, height?: 'normal'): string[] =>
  real<TextStyle>(tokens.type as Record<string, TextStyle | string>).flatMap(([name, [size, weight, spacing]]) => {
    const text = `  --text-${kebab(name)}`;
    return [
      `${text}: ${size}px;`,
      ...(height ? [`${text}--line-height: ${height};`] : []),
      `${text}--letter-spacing: ${spacing}em;`,
      `${text}--font-weight: ${weight};`,
    ];
  });
/** What Tailwind turns into classes. Its own colors, corners and sizes are switched off. */
const themeLines = (tokens: Tokens): string[] => {
  const colors = colorsOf(tokens, 'light').map(([name]) => name);
  return [
    ...['color', 'radius', 'shadow', 'font', 'ease', 'animate'].map((kind) => `  --${kind}-*: initial;`),
    `  --font-sans: '${tokens.fonts.sans}', '${tokens.fonts.indic}', system-ui, sans-serif;`,
    `  --font-mono: '${tokens.fonts.mono}', ui-monospace, monospace;`,
    ...colors.filter((name) => !isShadow(name)).map((name) => `  --color-${name}: var(--${name});`),
    '  --shadow-rest: var(--shadow);',
    '  --shadow-lift: var(--lift);',
    ...real<number>(tokens.radius).map(([name, size]) => `  --radius-${kebab(name)}: ${size}px;`),
  ];
};
/** Devanagari has signs above and below the line, and its letters hang together. So: more height, and nothing pulled tight. */
const LEAST_INDIC_HEIGHT = 1.5;
const indic = (tokens: Tokens): string => {
  const lines = typeNames(tokens).flatMap((name) => [
    `  --text-${kebab(name)}--line-height: ${LEAST_INDIC_HEIGHT};`,
    `  --text-${kebab(name)}--letter-spacing: 0em;`,
  ]);
  return `:lang(hi), :lang(mr), :lang(ne) {\n${[...lines, ...heightLines(tokens, LEAST_INDIC_HEIGHT)].join('\n')}\n}`;
};
const timeClasses = (motion: MotionFile): string =>
  Object.keys(motion.times)
    .map((name) => `@utility time-${name} {\n  transition-duration: var(--time-${name});\n}`)
    .join('\n');
/** Only what works goes round and round: the ring in a busy button, and the shapes while something loads. Their numbers are those of the movements. */
const endless = ({ motions }: MotionFile): string => {
  const track = (id: string, el: string) => motions.find((m) => m.id === id)?.tracks.find((t) => t.el === el);
  const ring = track('button', 'ring');
  const grey = track('waiting', 'grey');
  if (!ring || !grey) throw new Error('motion.json lost the ring or the grey shapes');
  const once = Math.round((ring.for * 360) / Number(ring.to));
  return `@theme {
  --animate-turn: turn ${once}ms linear infinite;
  --animate-wait: wait ${grey.for}ms var(--ease-${grey.ease}) infinite alternate;
  @keyframes turn { to { rotate: 360deg; } }
  @keyframes wait { from { opacity: ${grey.from}; } to { opacity: ${grey.to}; } }
}`;
};
/** An outline, since a shadow is gone when the person uses the colors of their system. */
const FOCUS = `@utility focus-ring {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}`;
const LESS = `@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}`;

export const webCss = (tokens: Tokens, motion: MotionFile): string =>
  `${variablesCss(tokens, motion)}
@theme {
  --text-*: initial;
  --spacing: 1px;
${[...textLines(tokens, 'normal'), ...heightLines(tokens)].join('\n')}
}
@theme inline {
${[...themeLines(tokens), ...Object.keys(motion.curves).map((name) => `  --ease-${name}: var(--ease-${name});`)].join('\n')}
}
@layer base {
  :root {
    line-height: normal;
  }
}
${timeClasses(motion)}
${endless(motion)}
${FOCUS}
${indic(tokens)}
${LESS}
`;

/** Uniwind reads the themes from variants inside one layer. */
export const phoneCss = (tokens: Tokens): string => {
  const inTheme = (theme: Theme) =>
    `    @variant ${theme} {\n${colorsOf(tokens, theme)
      .filter(([name]) => !isShadow(name))
      .map(([name, value]) => `      --color-${name}: ${value};`)
      .join('\n')}\n    }`;
  return `${HEAD}
@theme {
  --spacing: 1px;
  --font-sans: '${tokens.fonts.sans}';
  --font-mono: '${tokens.fonts.mono}';
${real<number>(tokens.radius)
  .map(([name, size]) => `  --radius-${kebab(name)}: ${size}px;`)
  .join('\n')}
${[...textLines(tokens), ...heightLines(tokens)].join('\n')}
}
@layer theme {
  :root {
${THEMES.map(inTheme).join('\n')}
  }
}
`;
};
