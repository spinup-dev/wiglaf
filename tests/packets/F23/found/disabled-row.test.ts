// The disabled drawing dims the row to 50% opacity. Row itself must carry that dimming when a page
// renders it; the drawn sample only gets it from an external wrapper in drawn-parts.tsx.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Row } from '../../../../packages/ui-web/surfaces/index.ts';

describe('disabled Row', () => {
  it('dims itself to 50% opacity when no outer wrapper supplies it', () => {
    const html = renderToStaticMarkup(
      createElement(Row, {
        title: 'Contract for Kaveri Textiles',
        sub: 'Quill, finished 8:52 AM',
        isDisabled: true,
        onPress: () => undefined,
      }),
    );
    expect(html).toMatch(/opacity-50/);
  });

  it('dims a small disabled row too', () => {
    const html = renderToStaticMarkup(
      createElement(Row, {
        size: 'small',
        title: 'Venue comparison',
        isDisabled: true,
        onPress: () => undefined,
      }),
    );
    expect(html).toMatch(/opacity-50/);
  });
});
