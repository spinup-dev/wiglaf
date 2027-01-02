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
  gradient?: string;
  opacity?: number;
  lines: number[][];
  ink: Color | null;
  type: { size: number; weight: number; family: string } | null;
};
/** A word or an icon, wherever it stands. An icon has no letters. */
export type Thing = {
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  ink: Color;
  size?: number;
  weight?: number;
};
export type Look = { boxes: Box[]; words: string[]; things: Thing[] };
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
  ...(want.isPicture !== got.isPicture || want.gradient !== got.gradient ? ['background image differs'] : []),
  ...((want.opacity ?? 1) !== (got.opacity ?? 1) ? ['opacity differs'] : []),
  ...(far(want.ground, got.ground, COLOR) ? [`ground is ${hex(got.ground)}, drawn ${hex(want.ground)}`] : []),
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
const middle = (t: Thing): [number, number] => [t.left + t.width / 2, t.top + t.height / 2];
const apart = (a: Thing, b: Thing): number => {
  const [[x1, y1], [x2, y2]] = [middle(a), middle(b)];
  return Math.hypot(x1 - x2, y1 - y2);
};
const thingFaults = (want: Thing, got: Thing, most: number): string[] => {
  const [[x1, y1], [x2, y2]] = [middle(want), middle(got)];
  return [
    ...(Math.abs(x1 - x2) > most || Math.abs(y1 - y2) > most
      ? [`stands ${round(x2 - x1)} px to the side and ${round(y2 - y1)} px below its place`]
      : []),
    ...(want.size === undefined && far([want.width, want.height], [got.width, got.height], most)
      ? ['has a different size']
      : []),
    ...(want.size === got.size ? [] : [`is ${got.size} px, drawn ${want.size}`]),
    ...(want.weight === got.weight ? [] : [`weighs ${got.weight}, drawn ${want.weight}`]),
    ...(far(want.ink, got.ink, COLOR) ? [`is ${hex(got.ink)}, drawn ${hex(want.ink)}`] : []),
  ];
};
/** Each word and icon of the drawing beside the nearest one of ours that says the same. */
const allThings = (want: Thing[], got: Thing[], most: number): string[] => {
  const free = new Set(got);
  const faults = want.flatMap((thing) => {
    const same = [...free].filter((g) => g.name === thing.name).sort((a, b) => apart(a, thing) - apart(b, thing));
    const [mine] = same;
    if (!mine)
      return thing.size === undefined
        ? [`${thing.name} is missing. Ours says data-icon with the same meaning`]
        : [`"${thing.name}" was not measured`];
    free.delete(mine);
    const name = thing.size === undefined ? thing.name : `"${thing.name}"`;
    return thingFaults(thing, mine, most).map((fault) => `${name} ${fault}`);
  });
  return faults.concat([...free].map((thing) => `${thing.name} is extra`));
};
const MOST_SAID = 12;
const cut = (faults: string[]): string[] =>
  faults.length > MOST_SAID
    ? [...faults.slice(0, MOST_SAID), `and ${faults.length - MOST_SAID} more words and icons like that`]
    : faults;

export const lookFaults = (want: Look, got: Look, limits: Limits): string[] => {
  const gone = missingFrom(want.words, got.words);
  const extra = missingFrom(got.words, want.words);
  return [
    ...boxFaults(want.boxes, got.boxes, limits),
    ...cut(allThings(want.things, got.things, limits.px)),
    ...(gone.length ? [`these words are missing: ${gone.slice(0, 30).join(' ')}`] : []),
    ...(extra.length ? [`these words aren't drawn: ${extra.slice(0, 30).join(' ')}`] : []),
  ];
};

const sameSize = (png: PNG, width: number, height: number): PNG => {
  const out = new PNG({ width, height });
  PNG.bitblt(png, out, 0, 0, Math.min(width, png.width), Math.min(height, png.height), 0, 0);
  return out;
};
const CELL = 24;
const MOST_PLACES = 4;
/** Where most of the difference is, in words, for whoever can't open the picture. pixelmatch paints what differs pure red. */
const placesOf = (diff: PNG): string => {
  const cells = new Map<string, number>();
  for (let i = 0; i < diff.data.length; i += 4) {
    if (diff.data[i] !== 255 || diff.data[i + 1] !== 0) continue;
    const at = i / 4;
    const cell = `${Math.floor((at % diff.width) / CELL) * CELL},${Math.floor(at / diff.width / CELL) * CELL}`;
    cells.set(cell, (cells.get(cell) ?? 0) + 1);
  }
  const most = [...cells].sort(([, a], [, b]) => b - a).slice(0, MOST_PLACES);
  return most.map(([cell, count]) => `${count} near ${cell}`).join(', ');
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
  const count = pixelmatch(one.data, two.data, diff.data, width, height, { threshold: 0 });
  const share = count / (width * height);
  return count <= FEW || share <= pixels
    ? { faults: [] }
    : {
        faults: [
          `${(share * 100).toFixed(1)}% of its pixels differ, ${pixels * 100}% may. Most of it: ${placesOf(diff)}`,
        ],
        diff: PNG.sync.write(diff),
      };
};
export const shotFaults = (want: Shot, got: Shot, limits: Limits): { faults: string[]; diff?: Buffer } => {
  const pixels = pixelFaults(want.png, got.png, limits);
  return { ...pixels, faults: [...lookFaults(want, got, limits), ...pixels.faults] };
};
