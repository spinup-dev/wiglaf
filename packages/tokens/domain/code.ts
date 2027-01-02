import { colorsOf } from './css.ts';
import { camel, type IconFile, INDIC, type MotionFile, real, type TextStyle, type Tokens } from './shapes.ts';

const HEAD = '// Made from design/ by pnpm gen. Change it there.';
const show = (value: unknown): string => JSON.stringify(value, null, 2);

export const valuesFile = (tokens: Tokens, motion: MotionFile): string => {
  const themes = Object.fromEntries(
    (['light', 'dark'] as const).map((theme) => [theme, Object.fromEntries(colorsOf(tokens, theme))]),
  );
  const type = Object.fromEntries(
    real<TextStyle>(tokens.type as Record<string, TextStyle | string>).map(([name, [size, weight, spacing]]) => [
      name,
      { size, weight, spacing },
    ]),
  );
  const sizes = {
    control: tokens.control,
    layout: tokens.layout,
    radius: Object.fromEntries(real<number>(tokens.radius)),
    lines: Object.fromEntries(real<number>(tokens.lines)),
    widths: Object.fromEntries(real<number>(tokens.widths)),
    type,
    indic: INDIC,
  };
  const movements = Object.fromEntries(
    motion.motions.map(({ id, on, length, loop, finger, tracks }) => [
      camel(id),
      { id, on, length, ...(loop ? { loop } : {}), ...(finger ? { finger } : {}), tracks },
    ]),
  );
  return [
    HEAD,
    "import type { Movement } from './domain/shapes.ts';",
    `export const themes = ${show(themes)} as const;`,
    `export const hues = ${show(tokens.hues)} as const;`,
    `export const sizes = ${show(sizes)} as const;`,
    `export const fonts = ${show(tokens.fonts)} as const;`,
    `export const times = ${show(motion.times)} as const;`,
    `export const curves = ${show(motion.curves)} as const;`,
    `const all = ${show(movements)} satisfies Record<string, Movement>;`,
    'export const movements: Record<keyof typeof all, Movement> = all;',
    '',
  ].join('\n');
};

/** Only the icons we name come into the app. */
export const iconsFile = ({ meaning }: IconFile, from: string): string => {
  const names = [...new Set(Object.values(meaning))].sort();
  const local = (file: string): string => `${camel(`x-${file}`).slice(1)}Icon`;
  return [
    HEAD,
    ...names.map((file) => `import ${local(file)} from '${from}/core-filled/${file.replace(/-fill$/, '')}';`),
    '/** What it means, and the icon for it. */',
    `export const ICONS = {\n${Object.entries(meaning)
      .map(([name, file]) => `  '${name}': ${local(file)},`)
      .join('\n')}\n} as const;`,
    'export type IconName = keyof typeof ICONS;',
    '',
  ].join('\n');
};
