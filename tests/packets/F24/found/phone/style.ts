// React Native's styles as a browser writes them. Only what the phone parts use, and what would mend them.
import type { CSSProperties } from 'react';
import { settings } from './settings.ts';

export type Style = Record<string, unknown>;
type Given = Style | Given[] | false | null | undefined;
/** A moving number: a thing with a value now, that tells when it changes. */
export type Live = { read(): number | string; follow(tell: () => void): () => void; of?: unknown };

export const isLive = (value: unknown): value is Live =>
  typeof value === 'object' && value !== null && 'read' in value && 'follow' in value;
export const flat = (style: unknown): Style =>
  Array.isArray(style)
    ? Object.assign({}, ...(style as Given[]).map(flat))
    : typeof style === 'object' && style !== null
      ? (style as Style)
      : {};

const SAME: Record<string, string> = {
  paddingHorizontal: 'paddingInline',
  paddingVertical: 'paddingBlock',
  paddingStart: 'paddingInlineStart',
  paddingEnd: 'paddingInlineEnd',
  marginHorizontal: 'marginInline',
  marginVertical: 'marginBlock',
  marginStart: 'marginInlineStart',
  marginEnd: 'marginInlineEnd',
  start: 'insetInlineStart',
  end: 'insetInlineEnd',
  // A phone that reads from the right swaps these by itself: doLeftAndRightSwapInRTL is on.
  left: 'insetInlineStart',
  right: 'insetInlineEnd',
  marginLeft: 'marginInlineStart',
  marginRight: 'marginInlineEnd',
  paddingLeft: 'paddingInlineStart',
  paddingRight: 'paddingInlineEnd',
};
const ONLY_NATIVE = /^(shadow|elevation|textAlignVertical|includeFontPadding|writingDirection|borderCurve)/;
const LETTERS = new Set(['fontSize', 'lineHeight', 'letterSpacing']);

const inPx = (value: unknown): string => (typeof value === 'number' ? `${value}px` : String(value));
const now = (value: unknown): unknown => (isLive(value) ? value.read() : value);
const transformOf = (list: unknown): string =>
  typeof list === 'string'
    ? list
    : (list as Style[])
        .flatMap((one) => Object.entries(one))
        .map(([name, value]) => `${name}(${name.startsWith('translate') ? inPx(now(value)) : now(value)})`)
        .join(' ');
const shadowOf = (style: Style): string | undefined => {
  if (!style.shadowColor || !style.shadowOpacity) return undefined;
  const { width = 0, height = 0 } = (style.shadowOffset ?? {}) as { width?: number; height?: number };
  const solid = `calc(${style.shadowOpacity} * 100%)`;
  return `${width}px ${height}px ${inPx(style.shadowRadius ?? 0)} color-mix(in srgb, ${style.shadowColor} ${solid}, transparent)`;
};
const one = (name: string, value: unknown): [string, unknown] => {
  if (name === 'transform') return [name, transformOf(value)];
  if (name === 'transformOrigin') return [name, Array.isArray(value) ? value.map(inPx).join(' ') : value];
  if (name === 'flex') return [name, typeof value === 'number' ? `${value} 1 0px` : value];
  if (LETTERS.has(name)) return [name, `${Number(value) * settings.fontScale}px`];
  return [SAME[name] ?? name, now(value)];
};

export const css = (given: unknown): CSSProperties => {
  const style = flat(given);
  const entries = Object.entries(style)
    .filter(([name, value]) => value !== undefined && !ONLY_NATIVE.test(name))
    .map(([name, value]) => one(name, value));
  const shadow = shadowOf(style);
  return Object.fromEntries(shadow ? [...entries, ['boxShadow', shadow]] : entries) as CSSProperties;
};
/** Every moving number in a style. */
export const livesIn = (given: unknown): Live[] => {
  const all = Object.values(flat(given));
  const turned = Array.isArray(flat(given).transform) ? (flat(given).transform as Style[]).flatMap(Object.values) : [];
  return [...all, ...turned].filter(isLive);
};
