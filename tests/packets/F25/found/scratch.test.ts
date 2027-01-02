import { expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from './render.ts';

it('lists drawn states', async () => {
  const { surfaceParts } = await load<any>('drawn-parts.tsx');
  const out: string[] = [];
  for (const [part, states] of Object.entries<any>(surfaceParts)) {
    for (const [state, Comp] of Object.entries<any>(states)) {
      const html = renderToStaticMarkup(React.createElement(Comp));
      out.push(`### ${part} ${state}\n${html}`);
    }
  }
  require('node:fs').writeFileSync('/private/var/folders/s0/1z4hrz6n4wj43q6p1q74rps80000gn/T/opencode/f25/drawn.txt', out.join('\n\n'));
  expect(out.length).toBeGreaterThan(20);
});

declare const require: any;
