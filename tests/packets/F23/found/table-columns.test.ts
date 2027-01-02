// A column whose kind is primary takes the flexible width in the body cells. The header cell
// decides width only from the column index, so a primary column that is not first (or a first
// column that is not primary) puts the header and the body in different columns.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Table } from '../../../../packages/ui-web/surfaces/index.ts';

const columns = [
  { id: 'since', label: 'Since', kind: 'quiet' as const },
  { id: 'who', label: 'Who', kind: 'primary' as const },
  { id: 'worth', label: 'Worth', kind: 'money' as const },
];
const rows = [{ id: '1', cells: { since: '6 days', who: 'LightHouse Audio', worth: '₹98,000' } }];

const classesOf = (html: string, tag: 'th' | 'td'): string[] =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*class="([^"]*)"`, 'g'))].map((match) => match[1] ?? '');

describe('Table column widths', () => {
  it('gives the header and the body the same width rule for a primary column that is not first', () => {
    const html = renderToStaticMarkup(createElement(Table, { columns, rows }));
    const header = classesOf(html, 'th')[1] ?? '';
    const cell = classesOf(html, 'td')[1] ?? '';
    expect(header).toContain('flex-1');
    expect(cell).toContain('flex-1');
  });
});
