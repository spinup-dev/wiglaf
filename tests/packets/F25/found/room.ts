// How much room the texts of a part need, from its classes alone: enough to see what is too low, without a layout engine.
import { sizes } from '@app/tokens';
import type { Host } from './react.ts';
import { classesOf, sizeIn, styleOf } from './read.ts';

const type = sizes.type as Record<string, { size: number; spacing: number }>;
const typeOf = (name: string): { size: number; spacing: number } | undefined =>
  type[name.replace(/^text-/, '').replaceAll(/-(\w)/g, (_all, letter: string) => letter.toUpperCase())];

export type Line = { size: number; leading: number; spacing: number };

/** The size, line height and letter spacing of a text, from its classes and its style. */
export const lineOf = (host: Host): Line => {
  const style = styleOf(host);
  const own = classesOf(host).map(typeOf).find(Boolean) ?? { size: 14, spacing: 0 };
  const size = Number(style.fontSize ?? own.size);
  const named = (sizeIn(host, 'leading') ?? 120) / 100;
  const leading = style.lineHeight === undefined ? named : Number(style.lineHeight) / size;
  return { size, leading, spacing: Number(style.letterSpacing ?? own.spacing) };
};

const paddingOf = (host: Host): number => 2 * (sizeIn(host, 'p') ?? sizeIn(host, 'py') ?? 0);

/** How high what is in a box comes out, with one line for each text, at this size of text. */
export const contentHeight = (host: Host, scale: number): number => {
  if (host.type === 'Text') {
    const { size, leading } = lineOf(host);
    return size * leading * Math.min(scale, Number(host.props.maxFontSizeMultiplier ?? scale));
  }
  const kids = host.kids.filter((kid): kid is Host => typeof kid !== 'string' && !classesOf(kid).includes('absolute'));
  const heights = kids.map((kid) => heightOf(kid, scale));
  const gaps = Math.max(0, kids.length - 1) * (sizeIn(host, 'gap') ?? 0);
  const isRow = classesOf(host).includes('flex-row');
  const inner = isRow ? Math.max(0, ...heights) : heights.reduce((sum, one) => sum + one, gaps);
  return Math.max(inner, Number(host.props.size ?? 0)) + paddingOf(host);
};

/** How high a box comes out: as high as its class says, or else as its content. */
export const heightOf = (host: Host, scale = 1): number =>
  sizeIn(host, 'h') ?? Math.max(sizeIn(host, 'min-h') ?? 0, contentHeight(host, scale));

/** How high a press area is: its own height and what hitSlop adds above and below. */
export const pressHeight = (host: Host): number => {
  const slop = host.props.hitSlop as number | { top?: number; bottom?: number } | undefined;
  const added = typeof slop === 'number' ? slop * 2 : (slop?.top ?? 0) + (slop?.bottom ?? 0);
  return Math.round(heightOf(host) + added);
};
