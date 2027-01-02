import { figure, svgText } from '@app/brand';
import { movements, transition } from '@app/tokens';
import { expect, it } from 'vitest';
import { spread } from '../../../../design/motion/play.mjs';

// MOV-1, packages/tokens/domain/transition.ts:8. A misspelled part gets the delay of part1
// even though the reference player never animates it.
it('rejects a negative part number just as the live-forms drawing does', () => {
  const name = 'part-1';
  const tracks = spread(movements.liveForms.tracks, [name]);
  expect(tracks.some((track: { el: string }) => track.el === name)).toBe(false);
  expect(() => transition('liveForms', name, 'opacity')).toThrow();
});

const scout = () => figure({ trade: 'web', size: 40, theme: 'dark' });

// SPEC 14.1, packages/brand/domain/figure.ts:117. Hiding one shield sign for a frame
// removes the trade sign from the next drawing too, even in a separate email.
it('keeps the shield sign of each drawing independent', () => {
  const before = svgText(scout());
  const sign = scout().shapes.find((shape) => shape.layer === 'shield' && shape.tag === 'path');
  if (!sign) throw new Error('Scout has no trade sign');
  const original = { ...sign.at };
  try {
    sign.at.fill = 'none';
    expect(svgText(scout()) === before).toBe(true);
  } finally {
    sign.at = original;
  }
});

// SPEC 14.1, packages/brand/domain/shape.ts:31. Two dollar signs are legal in an SVG id.
// A replacement string collapses them to one, leaving the helmet without its gradient.
it('keeps a gradient reference connected to its drawing when the id contains dollar signs', () => {
  const svg = svgText(scout(), 'row$$1');
  const id = svg.match(/<linearGradient id="([^"]+)"/)?.[1];
  expect(id).toBeDefined();
  expect(svg.match(/url\(#([^)]+)\)/g)).toContain(`url(#${id})`);
});
