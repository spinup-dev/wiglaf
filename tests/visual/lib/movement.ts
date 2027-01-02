// What each part should look like at a moment, from design/motion/play.mjs, and where ours isn't.
import { look, spread } from '../../../design/motion/play.mjs';
import { colorsOf, type Motion, type Theme, type Track } from './drawings.ts';

type Values = Record<string, number | string>;
/** What page/measure.js reads of each part with a data-move. */
export type Moving = {
  shown: boolean;
  opacity: number;
  text: string;
  /** The parts around it that move too. */
  inside?: string[];
  [prop: string]: number | number[] | string | string[] | boolean | undefined;
};
export type Seen = Record<string, Moving[]>;

/** SPEC.md 16.3. Nobody changes these to pass. */
const LIMITS = { px: 2, share: 0.05, turn: 3, color: 3 };
const PX = new Set(['x', 'y', 'w', 'h', 'left', 'top', 'corner']);
const COLORS = new Set(['fill', 'ink', 'line']);
const ALMOST_GONE = 0.06;

const COLORS_OF = { dark: colorsOf('dark'), light: colorsOf('light') };
const colorIn =
  (theme: Theme) =>
  (value: string | Record<Theme, string>): string =>
    typeof value === 'object' ? value[theme] : (COLORS_OF[theme].get(value.slice(1)) ?? value);

const rgba = (text: string): number[] => {
  const found = /^#(..)(..)(..)(..)?$/.exec(text);
  if (found)
    return found
      .slice(1, 4)
      .map((v) => Number.parseInt(v, 16))
      .concat(Number.parseInt(found[4] ?? 'ff', 16) / 255);
  const values = (text.match(/[\d.]+/g) ?? []).map(Number);
  return [...values.slice(0, 3), values[3] ?? 1];
};
const round = (v: number): number => Math.round(v * 100) / 100;
const EPS = 1e-9;

const scaleOf = (want: Values, prop: 'sx' | 'sy'): number => Number(want.scale ?? 1) * Number(want[prop] ?? 1);
const alphaOf = (color: number[]): number => {
  const alpha = color[3] ?? 1;
  // measure.moving writes alpha out of 255; design colors mixed by play.mjs write a fraction.
  return Number.isInteger(alpha) ? alpha / 255 : alpha;
};
const colorOff = (prop: string, drawn: number[], mine: number[]): string | undefined =>
  drawn.slice(0, 3).some((v, i) => Math.abs(v - (mine[i] ?? 0)) > LIMITS.color) ||
  Math.abs((drawn[3] ?? 1) - alphaOf(mine)) > LIMITS.share + EPS
    ? `${prop} is ${mine}, should be ${drawn}`
    : undefined;
const numberOff = (prop: string, wanted: number, mine: number): string | undefined => {
  const apart =
    prop === 'turn' ? Math.abs(((((mine - wanted + 180) % 360) + 360) % 360) - 180) : Math.abs(mine - wanted);
  const most = PX.has(prop) ? LIMITS.px : prop === 'turn' ? LIMITS.turn : LIMITS.share;
  return apart > most + EPS ? `${prop} is ${round(mine)}, should be ${round(wanted)}` : undefined;
};
const isOff = (prop: string, want: Values, got: Moving): string | undefined => {
  const value = want[prop] ?? '';
  if (prop === 'text') return got.text === value ? undefined : `says "${got.text}", should say "${value}"`;
  if (COLORS.has(prop)) return colorOff(prop, rgba(String(value)), got[prop] as number[]);
  const wanted = prop === 'sx' || prop === 'sy' ? scaleOf(want, prop) : Number(value);
  return numberOff(prop, wanted, Number(got[prop]));
};
const isGone = (want: Values): boolean => Number(want.show ?? 1) < 0.5 || Number(want.opacity ?? 1) < ALMOST_GONE;

const partFaults = (name: string, all: Record<string, Values>, got: Moving[] | undefined): string[] => {
  const want: Values = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, opacity: 1, ...all[name] };
  // What stands in something unseen, such as the ring of a button at rest, needn't be there.
  const isOuterGone = got?.some((g) => g.inside?.some((outer) => all[outer] && isGone(all[outer]))) ?? false;
  const seen = got?.filter((g) => g.shown) ?? [];
  if (isGone(want))
    return seen.every((g) => g.opacity <= LIMITS.share + EPS) ? [] : [`${name} shows, and shouldn't yet`];
  if (!seen.length) return isOuterGone ? [] : [`${name} isn't there. Does it carry data-move="${name}"?`];
  return Object.keys(want)
    .filter((prop) => prop !== 'show' && prop !== 'scale')
    .flatMap((prop) => {
      const off = seen.map((g) => isOff(prop, want, g)).find(Boolean);
      return off ? [`${name}: ${off}`] : [];
    });
};
/** The tracks of things that belong to the app. The hand and the finger of the demo don't. */
const ours = (motion: Motion): Track[] => motion.tracks.filter((t) => !t.el.startsWith('demo-'));

/** A part that's only there at another moment is named at each, as not shown. Or nobody would miss it, and nobody would know where it belongs. */
export const withAbsent = (moments: Seen[]): Seen[] => {
  const known: Seen = Object.assign({}, ...moments);
  const absent = Object.entries(known).map(([name, all]) => [name, all.map((one) => ({ ...one, shown: false }))]);
  return moments.map((seen) => ({ ...Object.fromEntries(absent), ...seen }));
};

/** Names with a * stand for as many parts as ours has, but never for none. */
export const momentFaults = (motion: Motion, ms: number, theme: Theme, seen: Seen): string[] => {
  const names = Object.keys(seen);
  const tracks = ours(motion);
  const expanded = spread(tracks, names);
  const none = [...new Set(tracks.map((t) => t.el))]
    .filter(
      (el) =>
        el.endsWith('*') && !names.some((n) => n.startsWith(el.slice(0, -1)) && /^\d+$/.test(n.slice(el.length - 1))),
    )
    .map((el) => `nothing is marked data-move="${el.slice(0, -1)}0"`);
  const want = look(expanded, ms, colorIn(theme)) as Record<string, Values>;
  return [...none, ...Object.keys(want).flatMap((name) => partFaults(name, want, seen[name]))].map(
    (fault) => `at ${ms} ms ${fault}`,
  );
};
