import { INDIC, kebab, type MotionFile, real, type TextStyle, type Theme, type Tokens } from './shapes.ts';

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
/** Tailwind's own, switched off: a class that isn't ours does nothing. */
const offLines = (...kinds: string[]): string[] => kinds.map((kind) => `  --${kind}-*: initial;`);
/** The corners, the lines and the shadows, the same on the web and the phone. --shadow and --lift follow the theme. */
const edgeLines = (tokens: Tokens): string[] => [
  '  --shadow-rest: var(--shadow);',
  '  --shadow-lift: var(--lift);',
  ...real<number>(tokens.radius).map(([name, size]) => `  --radius-${kebab(name)}: ${size}px;`),
  ...real<number>(tokens.lines).map(([name, size]) => `  --border-width-${kebab(name)}: ${size}px;`),
];
/** What Tailwind turns into classes on the web, each with the name of its variable. */
const themeLines = (tokens: Tokens, motion: MotionFile): string[] => [
  ...offLines('color', 'radius', 'shadow', 'font', 'tracking', 'container', 'ease', 'animate', 'breakpoint'),
  `  --font-sans: '${tokens.fonts.sans}', '${tokens.fonts.indic}', system-ui, sans-serif;`,
  `  --font-mono: '${tokens.fonts.mono}', ui-monospace, monospace;`,
  `  --font-indic: '${tokens.fonts.indic}', system-ui, sans-serif;`,
  ...colorsOf(tokens, 'light').flatMap(([name]) => (isShadow(name) ? [] : [`  --color-${name}: var(--${name});`])),
  ...edgeLines(tokens),
  ...real<number>(tokens.widths).map(([name, size]) => `  --breakpoint-${kebab(name)}: ${size}px;`),
  ...Object.keys(motion.curves).map((name) => `  --ease-${name}: var(--ease-${name});`),
  // transition-colors with no time beside it moves as a button does under the pointer.
  '  --default-transition-duration: var(--time-leave);',
  '  --default-transition-timing-function: var(--ease-press);',
];
/** dark: goes by the theme a person picked, and by the computer only when nothing is picked. A light piece inside a dark page stays light. */
const DARK = `@custom-variant dark {
  &:where([data-theme='dark'], [data-theme='dark'] *):not(:where([data-theme='dark'] [data-theme='light'], [data-theme='dark'] [data-theme='light'] *)) {
    @slot;
  }
  @media (prefers-color-scheme: dark) {
    &:where(:root:not([data-theme]), :root:not([data-theme]) *):not(:where([data-theme='light'], [data-theme='light'] *)) {
      @slot;
    }
  }
}`;
const INDIC_LANGUAGES = ['hi', 'mr', 'ne'];
/** The variables are for a class on Hindi text. Hindi marked inside an English title has no class and would inherit what the title worked out, so it gets the two itself. */
const indic = (tokens: Tokens): string => {
  const lines = typeNames(tokens).flatMap((name) => [
    `  --text-${kebab(name)}--line-height: ${INDIC.lineHeight};`,
    `  --text-${kebab(name)}--letter-spacing: ${INDIC.letterSpacing}em;`,
  ]);
  const inside = INDIC_LANGUAGES.map((language) => `:lang(${language})[lang]`).join(', ');
  return `${INDIC_LANGUAGES.map((language) => `:lang(${language})`).join(', ')} {
${[...lines, ...heightLines(tokens, INDIC.lineHeight)].join('\n')}
}
@layer base {
  ${inside} {
    line-height: ${INDIC.lineHeight};
    letter-spacing: ${INDIC.letterSpacing}em;
  }
}`;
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
/** In the order of Tailwind's own list, so a class that gives a shadow and the ring go together, whichever comes first. */
const SHADOWS = ['inset-shadow', 'inset-ring-shadow', 'ring-offset-shadow', 'ring-shadow', 'shadow'];
/** As drawn: a gap in the color of the page, then a line of ink. Both are shadows, since an outline rounds its corners in another way.
 * A shadow is gone when the person uses the colors of their system. There an outline takes over, and the system gives it its color.
 * It waits for that, or transition-all would show it fading away each time. */
const webFocus = `@utility focus-ring {
  --tw-ring-offset-shadow: 0 0 0 2px var(--pane);
  --tw-ring-shadow: 0 0 0 4px var(--ink);
  box-shadow: ${SHADOWS.map((name) => `var(--tw-${name}, 0 0 #0000)`).join(', ')};
  outline-style: none;
  @media (forced-colors: active) {
    outline: 2px solid transparent;
    outline-offset: 2px;
  }
}`;
/** An outline, which the phone draws by itself. */
const phoneFocus = `@utility focus-ring {
  outline: 2px solid var(--color-ink);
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
  --leading-*: initial;
  --spacing: 1px;
${[...textLines(tokens, 'normal'), ...heightLines(tokens)].join('\n')}
}
@theme inline {
${themeLines(tokens, motion).join('\n')}
}
${DARK}
@layer base {
  :root {
    line-height: normal;
  }
}
${timeClasses(motion)}
${endless(motion)}
${webFocus}
${indic(tokens)}
${LESS}
`;

/** Uniwind reads the themes from variants inside one layer. Tailwind makes a class only of a name that @theme has, so each color stands there too. */
export const phoneCss = (tokens: Tokens): string => {
  const colors = (theme: Theme, indent: string) =>
    colorsOf(tokens, theme).flatMap(([name, value]) => (isShadow(name) ? [] : [`${indent}--color-${name}: ${value};`]));
  const shadows = (theme: Theme) =>
    colorsOf(tokens, theme).flatMap(([name, value]) => (isShadow(name) ? [`      --${name}: ${value};`] : []));
  const inTheme = (theme: Theme) =>
    `    @variant ${theme} {\n${[...colors(theme, '      '), ...shadows(theme)].join('\n')}\n    }`;
  return `${HEAD}
@theme {
${offLines('color', 'radius', 'shadow', 'font', 'tracking', 'leading', 'container', 'text').join('\n')}
  --spacing: 1px;
  --font-sans: '${tokens.fonts.sans}', '${tokens.fonts.indic}', system-ui, sans-serif;
  --font-mono: '${tokens.fonts.mono}', ui-monospace, monospace;
  --font-indic: '${tokens.fonts.indic}', system-ui, sans-serif;
${[...colors('light', '  '), ...textLines(tokens), ...heightLines(tokens)].join('\n')}
}
@theme inline {
${edgeLines(tokens).join('\n')}
}
@layer theme {
  :root {
${THEMES.map(inTheme).join('\n')}
  }
}
${phoneFocus}
`;
};
