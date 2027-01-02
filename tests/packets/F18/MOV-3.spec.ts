import { expect, test } from '@playwright/test';
import { look } from '../../../design/motion/play.mjs';
import { type Motion, motions, THEMES, type Theme, type Track } from '../../visual/lib/drawings.ts';
import type { Seen } from '../../visual/lib/movement.ts';
import { phone } from './phone.ts';

function sample(): Motion {
  const motion = motions.find((m) => m.id === 'phone-sheet');
  if (!motion) throw new Error('No phone-sheet in motion.json');
  return structuredClone(motion);
}

// The host gets only the animation to run. The checker always gets the original.
const plants: [string, (opening: Track) => void][] = [
  [
    '40% slower',
    (t) => {
      t.for *= 1.4;
    },
  ],
  [
    'from above',
    (t) => {
      t.from = -Number(t.from);
    },
  ],
  [
    'jumps at the end',
    (t) => {
      t.at += t.for;
      t.for = 0;
    },
  ],
  [
    'starts late',
    (t) => {
      t.at += 100;
    },
  ],
];

function expected(motion: Motion, ms: number) {
  const values = look(motion.tracks, ms, String) as { sheet: { y: number }; dim: { opacity: number } };
  return { y: Number(values.sheet.y), opacity: Number(values.dim.opacity) };
}

async function play(scene: Motion, theme: Theme) {
  const host = await phone();
  const original = sample();
  const clock = await host.reanimated(scene, theme);
  const frames = [];
  try {
    for (const ms of original.shots) {
      await clock.to(ms);
      const seen = await clock.measure();
      expect(await clock.measure()).toEqual(seen);
      frames.push({ ms, seen, faults: host.momentFaults(original, ms, theme, seen) });
    }
    return frames;
  } finally {
    await clock.close();
  }
}

test('MOV-3, Reanimated holds every shot at the position and opacity in play.mjs', async () => {
  for (const theme of THEMES) {
    const motion = sample();
    for (const { ms, seen, faults } of await play(motion, theme)) {
      const { y, opacity } = expected(motion, ms);
      expect(Math.abs(Number(seen.sheet?.[0]?.y) - y)).toBeLessThanOrEqual(3);
      expect(Math.abs(Number(seen.dim?.[0]?.opacity) - opacity)).toBeLessThanOrEqual(0.05);
      expect(faults).toEqual([]);
    }
  }
});

for (const [name, change] of plants)
  test(`MOV-3, the sheet fails when it ${name}`, async () => {
    for (const theme of THEMES) {
      const scene = sample();
      const opening = scene.tracks.find((t) => t.el === 'sheet' && t.at === 0);
      if (!opening) throw new Error('No opening track');
      change(opening);
      const frames = await play(scene, theme);
      const wrong = frames.filter(({ ms }) => Math.abs(expected(scene, ms).y - expected(sample(), ms).y) > 3);
      expect(wrong.length).toBeGreaterThan(0);
      for (const { ms, faults, seen } of wrong) {
        expect(Math.abs(Number(seen.sheet?.[0]?.y) - expected(scene, ms).y)).toBeLessThanOrEqual(3);
        expect(faults).toContainEqual(expect.stringMatching(/sheet/));
      }
    }
  });

test('MOV-3, three points and five percent are inclusive in both directions', async () => {
  const host = await phone();
  const motion = sample();
  const ms = 1200;
  const { y, opacity } = expected(motion, ms);
  const faults = (dy: number, fade: number) => {
    const seen: Seen = {
      sheet: [{ shown: true, text: '', opacity: 1, y: y + dy }],
      dim: [{ shown: true, text: '', opacity: opacity + fade }],
    };
    return host.momentFaults(motion, ms, 'dark', seen);
  };
  for (const sign of [-1, 1]) {
    expect(faults(sign * 3, sign * 0.0499)).toEqual([]);
    expect(faults(sign * 3.1, 0)).toContainEqual(expect.stringMatching(/sheet/));
    expect(faults(0, sign * 0.051)).toContainEqual(expect.stringMatching(/dim/));
  }
  expect(
    host.momentFaults(motion, 1600, 'dark', {
      sheet: [{ shown: true, text: '', opacity: 1, y: 440 }],
      dim: [{ shown: true, text: '', opacity: 0.05 }],
    }),
  ).toEqual([]);
  expect(host.momentFaults(motion, ms, 'dark', {})).toContainEqual(expect.stringMatching(/sheet/));
});
