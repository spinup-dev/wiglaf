// Two looks at the same thing, the drawing's and ours, and everything in which they differ.
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

type Color = number[];
export type Box = {
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  corners: number[];
  ground: Color;
  isPicture: boolean;
  lines: number[][];
  ink: Color | null;
  type: { size: number; weight: number; family: string } | null;
};
export type Look = { boxes: Box[]; words: string[] };
export type Shot = Look & { png: Buffer };
export type Limits = { px: number; pixels: number };
/** SPEC.md 16.3. Nobody changes these to pass. */
export const SCREEN: Limits = { px: 4, pixels: 0.015 };
export const PART: Limits = { px: 2, pixels: 0.015 };
/** Out of 255. Two ways of writing one color may round apart by this much. */
const COLOR = 3;
const CORNER = 0.6;

const far = (a: number[], b: number[], most: number): boolean => a.some((v, i) => Math.abs(v - (b[i] ?? 0)) > most);
const hex = (c: Color): string =>
  `#${c
    .slice(0, 3)
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();
const round = (v: number): number => Math.round(v * 10) / 10;

const placeFaults = (want: Box, got: Box, most: number): string[] =>
  (['left', 'top', 'width', 'height'] as const)
    .filter((side) => Math.abs(want[side] - got[side]) > most)
    .map((side) => `${side} is ${round(got[side])}, drawn ${round(want[side])}`);
const typeFaults = ({ type: want, ink }: Box, got: Box): string[] => {
  if (!want || !got.type) return [];
  return [
    ...(want.size === got.type.size ? [] : [`letters are ${got.type.size} px, drawn ${want.size}`]),
    ...(want.weight === got.type.weight ? [] : [`letters weigh ${got.type.weight}, drawn ${want.weight}`]),
    ...(want.family === got.type.family ? [] : [`letters are ${got.type.family}, drawn ${want.family}`]),
    ...(ink && got.ink && far(ink, got.ink, COLOR) ? [`words are ${hex(got.ink)}, drawn ${hex(ink)}`] : []),
  ];
};
const styleFaults = (want: Box, got: Box): string[] => [
  ...(far(want.corners, got.corners, CORNER)
    ? [`corners are ${got.corners.join(' ')}, drawn ${want.corners.join(' ')}`]
    : []),
  ...(!want.isPicture && !got.isPicture && far(want.ground, got.ground, COLOR)
    ? [`ground is ${hex(got.ground)}, drawn ${hex(want.ground)}`]
    : []),
  ...want.lines.flatMap((line, i) => {
    const mine = got.lines[i] ?? [];
    if (Math.abs((line[0] ?? 0) - (mine[0] ?? 0)) > 0.5)
      return [`line ${i + 1} of 4 is ${mine[0]} px, drawn ${line[0]}`];
    return far(line.slice(1), mine.slice(1), COLOR)
      ? [`line ${i + 1} of 4 is ${hex(mine.slice(1))}, drawn ${hex(line.slice(1))}`]
      : [];
  }),
];

const countOf = <T>(list: T[]): Map<T, number> => {
  const counts = new Map<T, number>();
  for (const one of list) counts.set(one, (counts.get(one) ?? 0) + 1);
  return counts;
};
const missingFrom = (list: string[], other: string[]): string[] => {
  const counts = countOf(other);
  return list.filter((word) => {
    const left = counts.get(word) ?? 0;
    counts.set(word, left - 1);
    return left <= 0;
  });
};

const boxFaults = (want: Box[], got: Box[], limits: Limits): string[] =>
  [...new Set([...want, ...got].map((b) => b.name))].flatMap((name) => {
    const drawn = want.filter((b) => b.name === name);
    const ours = got.filter((b) => b.name === name);
    if (drawn.length !== ours.length) return [`${ours.length} boxes are marked ${name}, ${drawn.length} are drawn`];
    return drawn.flatMap((box, i) => {
      const mine = ours[i] as Box;
      const faults = [...placeFaults(box, mine, limits.px), ...styleFaults(box, mine), ...typeFaults(box, mine)];
      return faults.map((fault) => `${name}${drawn.length > 1 ? ` ${i + 1}` : ''}: ${fault}`);
    });
  });
export const lookFaults = (want: Look, got: Look, limits: Limits): string[] => {
  const gone = missingFrom(want.words, got.words);
  const extra = missingFrom(got.words, want.words);
  return [
    ...boxFaults(want.boxes, got.boxes, limits),
    ...(gone.length ? [`these words are missing: ${gone.slice(0, 30).join(' ')}`] : []),
    ...(extra.length ? [`these words aren't drawn: ${extra.slice(0, 30).join(' ')}`] : []),
  ];
};

const sameSize = (png: PNG, width: number, height: number): PNG => {
  const out = new PNG({ width, height });
  PNG.bitblt(png, out, 0, 0, Math.min(width, png.width), Math.min(height, png.height), 0, 0);
  return out;
};
/** In a very small box a few pixels of a letter's edge are already more than the share. */
const FEW = 24;
export const pixelFaults = (want: Buffer, got: Buffer, { px, pixels }: Limits): { faults: string[]; diff?: Buffer } => {
  const [a, b] = [PNG.sync.read(want), PNG.sync.read(got)];
  if (Math.abs(a.width - b.width) > px || Math.abs(a.height - b.height) > px)
    return { faults: [`it's ${b.width} by ${b.height}, drawn ${a.width} by ${a.height}`] };
  const [width, height] = [Math.max(a.width, b.width), Math.max(a.height, b.height)];
  const diff = new PNG({ width, height });
  const [one, two] = [sameSize(a, width, height), sameSize(b, width, height)];
  const count = pixelmatch(one.data, two.data, diff.data, width, height, { threshold: 0.1 });
  const share = count / (width * height);
  return count <= FEW || share <= pixels
    ? { faults: [] }
    : {
        faults: [`${(share * 100).toFixed(1)}% of its pixels differ, ${pixels * 100}% may`],
        diff: PNG.sync.write(diff),
      };
};
export const shotFaults = (want: Shot, got: Shot, limits: Limits): { faults: string[]; diff?: Buffer } => {
  const pixels = pixelFaults(want.png, got.png, limits);
  return { ...pixels, faults: [...lookFaults(want, got, limits), ...pixels.faults] };
};
