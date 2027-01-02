// Sidebar's account foot becomes a button when there is no href. Rail always builds an anchor and
// substitutes href="#" when href is absent, which makes an unexplained jump to the top of the page.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Rail } from '../../../../packages/ui-web/surfaces/index.ts';

describe('Rail account without an href', () => {
  it('does not invent an href="#" anchor', () => {
    const html = renderToStaticMarkup(
      createElement(Rail, {
        here: '/',
        items: [],
        account: { initial: 'M', name: 'Meera', spentPercent: 37 },
      }),
    );
    expect(html).not.toContain('href="#"');
  });
});
