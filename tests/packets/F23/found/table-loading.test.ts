// MOVE-waiting-F23: grey shapes for a loading state get a little lighter and darker, slowly,
// 1.4 seconds there and back. Skeleton's shapes use animate-wait; Table's loading rows do not.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Table } from '../../../../packages/ui-web/surfaces/index.ts';

const columns = [
  { id: 'who', label: 'Who', kind: 'primary' as const },
  { id: 'since', label: 'Since', kind: 'quiet' as const },
  { id: 'worth', label: 'Worth', kind: 'money' as const },
];

describe('Table loading state', () => {
  it('keeps its grey shapes moving with animate-wait', () => {
    const html = renderToStaticMarkup(createElement(Table, { columns, rows: [], isLoading: true }));
    expect(html).toMatch(/animate-wait/);
  });
});
