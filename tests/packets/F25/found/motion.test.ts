// The five movements the phone parts play, at the moments design/motion.json names (MOVE-*-F25, MOV-3, MOV-5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { look } from '../../../../design/motion/play.mjs';
import { ROOT } from './load.ts';
import { moveOf, styleOf, textOf } from './read.ts';
import { Stage } from './stage.ts';

type Seen = Record<string, number | string>;
type Track = { el: string; prop: string; from: unknown; to: unknown };
type Motion = { id: string; shots: number[]; tracks: Track[] };
type Step = { at: number; run: () => void };
type Moves = Record<string, { Scene: () => null; play: Step[] }>;

const { motions } = JSON.parse(readFileSync(join(ROOT, 'design/motion.json'), 'utf8')) as { motions: Motion[] };

/** A color on its way is compared by its share of the way. */
const asShare = (track: Track): Track => (track.prop === 'fill' ? { ...track, from: 0, to: 1 } : track);

/** How far off each may be: 3 points, 5% of see-through, and the same of a scale or a color. */
const NEAR: Record<string, number> = { x: 3, y: 3, opacity: 0.05, scale: 0.005, sx: 0.02, fill: 0.05, text: 0.02 };

const seenOf = (stage: Stage, el: string): Seen => {
  // What is not there any more can't be seen.
  if (!stage.has(el)) return { opacity: 0 };
  const host = stage.the(el);
  const style = styleOf(host);
  return {
    opacity: Number(style.opacity ?? 1),
    y: moveOf(host, 'translateY') ?? 0,
    scale: moveOf(host, 'scale') ?? 1,
    sx: moveOf(host, 'scaleX') ?? 1,
    fill: Number(style.backgroundColor),
    text: textOf(host),
  };
};

const numberIn = (value: number | string): number =>
  typeof value === 'number' ? value : Number(/[\d.]+/.exec(value)?.[0] ?? Number.NaN);

const offAt = (stage: Stage, motion: Motion, ms: number): string[] => {
  const want = look(motion.tracks.map(asShare), ms, String) as Record<string, Seen>;
  return Object.entries(want).flatMap(([el, props]) => {
    const seen = seenOf(stage, el);
    if (props.opacity === 0 && seen.opacity === 0) return [];
    return Object.entries(props)
      .filter(([prop, value]) => Math.abs(numberIn(seen[prop] ?? Number.NaN) - numberIn(value)) > (NEAR[prop] ?? 0))
      .map(([prop, value]) => `at ${ms} ms ${el} has ${prop} ${seen[prop]}, and not ${value}`);
  });
};

type Playing = { stage: Stage; plan: Step[]; to: (ms: number) => void };

/** A scene of drawn-moves.tsx. `to` lets time go by, and does each step of its play when its moment comes. */
const scene = async (id: string, hasLessMotion = false): Promise<Playing> => {
  const stage = await Stage.with({ hasLessMotion });
  const move = (stage.file('drawn-moves.tsx').phoneMoves as Moves)[id];
  if (!move) throw new Error(`drawn-moves.tsx has no movement ${id}`);
  stage.draw(move.Scene);
  const plan = [...move.play];
  const to = (ms: number): void => {
    while (plan[0] && plan[0].at <= ms) {
      const step = plan.shift() as Step;
      stage.pass(step.at - stage.clock.now);
      step.run();
      stage.settle();
    }
    stage.pass(ms - stage.clock.now);
  };
  return { stage, plan: move.play, to };
};

describe.each(['dialog', 'toast', 'waiting', 'rows', 'limit'])('MOVE-%s-F25', (id) => {
  it('has each part where design/motion.json says', async () => {
    const motion = motions.find((one) => one.id === id) as Motion;
    const { stage, to } = await scene(id);
    const off = motion.shots.flatMap((ms) => {
      to(ms);
      return offAt(stage, motion, ms);
    });
    expect(off).toEqual([]);
  });

  it('is at its end at once with less motion', async () => {
    const { stage, plan, to } = await scene(id, true);
    for (const step of plan) {
      to(step.at);
      const now = JSON.stringify(stage.hosts.map(styleOf));
      stage.pass(8);
      expect(JSON.stringify(stage.hosts.map(styleOf))).toBe(now);
    }
  });
});
