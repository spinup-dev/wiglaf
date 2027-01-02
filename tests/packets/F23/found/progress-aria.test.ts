// The bar itself clamps its width to 0..100%, but the progressbar still announces the raw value
// and total, so assistive tech can hear aria-valuenow greater than aria-valuemax or below zero.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Progress } from '../../../../packages/ui-web/surfaces/index.ts';

const attrs = (html: string) => ({
  now: Number(/aria-valuenow="([^"]*)"/.exec(html)?.[1]),
  max: Number(/aria-valuemax="([^"]*)"/.exec(html)?.[1]),
  min: Number(/aria-valuemin="([^"]*)"/.exec(html)?.[1]),
});

describe('Progress aria values', () => {
  it('clamps aria-valuenow to the announced range', () => {
    for (const [value, of] of [
      [150, 100],
      [-5, 100],
      [10, 0],
    ] as const) {
      const { now, max, min } = attrs(renderToStaticMarkup(createElement(Progress, { value, of, label: 'spent' })));
      expect(now, `${value} of ${of}`).toBeGreaterThanOrEqual(min);
      expect(now, `${value} of ${of}`).toBeLessThanOrEqual(max);
    }
  });
});
