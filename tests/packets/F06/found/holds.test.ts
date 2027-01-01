// What was tried without a browser, and held. The movements here are the ones that play.mjs itself draws, read as page/measure.js would read them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeTests, readRules } from '../../../../build/lib.mjs';
import { look, spread } from '../../../../design/motion/play.mjs';
import {
  colorsOf,
  type Motion,
  motions,
  ourMotions,
  ourParts,
  ourScreens,
  packets,
  parts,
  screens,
  THEMES,
  type Theme,
} from '../../../visual/lib/drawings.ts';
import { type Moving, momentFaults, type Seen } from '../../../visual/lib/movement.ts';
import { HERE } from '../built.ts';
import { type Move, PLANTS, type Plant, tracksOf } from '../drawn/sample.ts';

type Values = Record<string, number | string>;
const COLORS = { dark: colorsOf('dark'), light: colorsOf('light') };
const inNumbers = (color: string): number[] =>
  color.startsWith('#')
    ? [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16)).concat(255)
    : (color.match(/[\d.]+/g) ?? []).map(Number);
const asSeen = (values: Values): Moving => {
  const scale = Number(values.scale ?? 1);
  const colors = ['fill', 'ink', 'line'].filter((prop) => prop in values);
  return {
    ...values,
    ...Object.fromEntries(colors.map((prop) => [prop, inNumbers(String(values[prop]))])),
    shown: Number(values.show ?? 1) >= 0.5,
    opacity: Number(values.opacity ?? 1),
    text: String(values.text ?? ''),
    sx: scale * Number(values.sx ?? 1),
    sy: scale * Number(values.sy ?? 1),
  };
};
const GROUP = [0, 1, 2];
const namesOf = (tracks: Move[]): string[] => [
  ...new Set(tracks.flatMap(({ el }) => (el.endsWith('*') ? GROUP.map((i) => el.slice(0, -1) + i) : [el]))),
];
/** Everything the check says of a movement that is played with these tracks. */
const faultsOf = (motion: Motion, theme: Theme, wrong: (track: Move) => Move[] = (track) => [track]): string[] => {
  const tracks = tracksOf(motion);
  const color = (value: string | Record<Theme, string>): string =>
    typeof value === 'object' ? value[theme] : (COLORS[theme].get(value.slice(1)) ?? value);
  const all = spread(tracks.flatMap(wrong), namesOf(tracks));
  return motion.shots.flatMap((ms) => {
    const now = look(all, ms, color) as Record<string, Values>;
    const seen: Seen = Object.fromEntries(Object.entries(now).map(([name, values]) => [name, [asSeen(values)]]));
    return momentFaults(motion, ms, theme, seen);
  });
};
const onWeb = motions.filter((motion) => motion.on !== 'phone');

describe('every movement of the web', () => {
  it.each(onWeb)('$id passes when it is played as it is drawn', (motion) => {
    for (const theme of THEMES) expect(faultsOf(motion, theme)).toEqual([]);
  });
  // What isn't found here can't be seen at the moments of `shots` in design/motion.json, which no packet may change. Asked.
  it.each<[Plant, string[]]>([
    ['40% slower', []],
    ['from the wrong side', ['page-change', 'answer-comes', 'window-updates', 'code-comes', 'menu', 'tip']],
    ['jumps at the end', ['faces']],
    ['60 ms late', ['keyboard-focus']],
  ])('fails when it is %s, apart from the ones whose moments do not show it', (plant, notShown) => {
    const wrong: (track: Move) => Move[] = PLANTS[plant];
    const changes = (motion: Motion): boolean =>
      JSON.stringify(tracksOf(motion).flatMap(wrong)) !== JSON.stringify(tracksOf(motion));
    const missed = onWeb
      .filter(changes)
      .filter((motion) => THEMES.every((theme) => !faultsOf(motion, theme, wrong).length));
    expect(missed.map(({ id }) => id).filter((id) => !notShown.includes(id))).toEqual([]);
  });
});

it('every picture, part and movement that the score waits for is made by the check, and no other', () => {
  const wanted = makeTests(readRules().rules, packets, screens, motions, parts)
    .filter((test: { from: string; on?: string }) => /^(picture|part|motion)$/.test(test.from) && test.on !== 'phone')
    .map((test: { id: string }) => test.id);
  const made = [
    ...ourScreens.flatMap(({ id }) => THEMES.map((theme) => `PIC-${id}-${theme}`)),
    ...ourParts.map(({ name }) => `PART-${name}-web`),
    ...ourMotions.map(({ motion, packet }) => `MOVE-${motion.id}-${packet}`),
  ];
  expect(made.length).toBeGreaterThan(200);
  expect(made.sort()).toEqual(wanted.sort());
});
it('every button that is painted coral on a mockup, apart from the website and the sign-in page, is a yes', () => {
  const painted = ourScreens.flatMap(({ id }) => {
    const html = readFileSync(join(HERE, `design/screens/web/dark/${id}.html`), 'utf8');
    return [...html.matchAll(/data-part="(button|primary|yes)"[^>]*background: #FF6B4A/g)].map(
      (found) => `${id} ${found[1]}`,
    );
  });
  expect(painted.length).toBeGreaterThan(5);
  expect(painted.filter((one) => !one.endsWith(' yes'))).toEqual([]);
});
