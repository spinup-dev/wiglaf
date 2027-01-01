/** design/tokens.json, design/motion.json and design/icons.json, as far as this package reads them. */
type Named = Record<string, string>;
export type Theme = 'light' | 'dark';
export type Tints = Record<'wash' | 'tint' | 'strong' | 'edge', string>;
export type Hue = { base: string; light: string; dark: string; textOnLight: string; onDark: Tints; onLight: Tints };
/** [size in px, weight, letter spacing in em] */
export type TextStyle = [number, number, number];
export type Tokens = {
  fonts: { sans: string; mono: string; indic: string };
  themes: Record<Theme, Named> & { note: string };
  hues: Record<string, Hue>;
  fixed: Named;
  terminal: Named;
  people: { colors: string[] };
  type: Record<string, TextStyle | string>;
  lineHeights: { values: number[] };
  radius: Record<string, number | string>;
  lines: Record<string, number | string>;
  widths: Record<string, number | string>;
  control: { web: number; webMain: number; phone: number; phoneMain: number };
  layout: Record<string, number>;
};
type Value = number | string | { dark: string; light: string };
export type Track = {
  el: string;
  prop: string;
  from: Value;
  to: Value;
  at: number;
  for: number;
  ease: string;
  each?: number;
  as?: string;
  digits?: number;
};
export type Finger = {
  moves: string;
  way: 'x' | 'y';
  follows: number;
  leavesPast: number;
  leavesAt: number;
  against?: number;
};
export type Movement = {
  id: string;
  on: 'web' | 'phone' | 'both';
  length: number;
  loop?: number;
  finger?: Finger;
  tracks: Track[];
};
export type MotionFile = {
  times: Record<string, number>;
  curves: Record<string, [number, number, number, number]>;
  motions: Movement[];
};
export type IconFile = { meaning: Named };
/** Devanagari has signs above and below the line, and its letters hang together. So: more height, and nothing pulled tight. Both in letter sizes. */
export const INDIC = { lineHeight: 1.5, letterSpacing: 0 } as const;

export const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
export const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
/** 'note' explains a list of tokens to a reader. It's no token. */
export const real = <T>(list: Record<string, T | string>): [string, T][] =>
  Object.entries(list).filter(([name]) => name !== 'note') as [string, T][];
