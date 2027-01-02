// SHL-3 and the Rail drawing say each sign stays at the same height as in Sidebar. Sidebar omits the
// 33 px group heading when no label is given, but Rail still reserves a 33 px placeholder for it,
// so the signs below a channel/helper group shift down by 33 px per omitted label.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Rail, Sidebar } from '../../../../packages/ui-web/surfaces/index.ts';

const channels = [{ id: 'march', href: '/c/march', label: 'march-launch', icon: 'hash' as const }];
const helpers = [{ id: 'scout', href: '/h/scout', trade: 'web' as const, name: 'Scout', status: 'On a website' }];

describe('Rail and Sidebar heights without group labels', () => {
  it('does not reserve heading height when channelsLabel and helpersLabel are absent', () => {
    const props = { here: '/', items: [], channels, helpers };
    const sidebar = renderToStaticMarkup(createElement(Sidebar, props));
    const rail = renderToStaticMarkup(createElement(Rail, props));
    const spacers = (html: string) => html.match(/h-33/g)?.length ?? 0;
    expect(spacers(rail)).toBe(spacers(sidebar));
  });
});
