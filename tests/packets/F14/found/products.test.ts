// What held: a wrong address opens nothing, and each product names what SPEC.md 10.1 and REC-1 have.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickProduct } from '../../../../packages/registry/domain/pick-product.ts';
import { assistant } from '../../../../products/assistant.ts';
import { sales } from '../../../../products/sales.ts';

const at = (host: string, appDomain = 'wiglaf.example'): string | undefined =>
  pickProduct([assistant, sales], { host, appDomain })?.id;

it.each([
  ['wiglaf.example', 'assistant'],
  ['WIGLAF.Example:443', 'assistant'],
  ['wiglaf.example.:8443', 'assistant'],
  ['sales.wiglaf.example', 'sales'],
  ['Sales.Wiglaf.Example.', 'sales'],
  ['SALES.wiglaf.example.:80', 'sales'],
])('%s opens %s', (host, id) => {
  expect(at(host)).toBe(id);
});

it.each([
  'www.wiglaf.example',
  'www.sales.wiglaf.example',
  'assistant.wiglaf.example',
  'x.sales.wiglaf.example',
  'evilwiglaf.example',
  'evil-sales.wiglaf.example',
  'notsales.wiglaf.example',
  'sales-wiglaf.example',
  'saleswiglaf.example',
  'wiglaf.example.evil.test',
  'sales.wiglaf.example.evil.test',
  'wiglafxexample',
  'sales.wiglaf-sites.example',
  'wiglaf.example..',
  '.wiglaf.example',
  'wiglaf.example:443:443',
  'wiglaf.example:443.',
  'wiglaf.example:x',
  'wiglaf.example@evil.test',
  'evil.test:80@wiglaf.example',
  'https://wiglaf.example',
  'wiglaf.example/sales',
  ' wiglaf.example',
  'wiglaf.example, sales.wiglaf.example',
  'localhost:5173',
  '127.0.0.1',
  '[::1]:5173',
  '{$APP_DOMAIN}',
  'sales.{$APP_DOMAIN}',
  'sales.',
  'sales',
  ':443',
  '',
  'undefined',
])('"%s" opens nothing', (host) => {
  expect(at(host)).toBeUndefined();
});

it.each([
  ['localhost:5173', 'localhost:5173', 'assistant'],
  ['sales.localhost:5173', 'localhost:5173', 'sales'],
  ['sales.localhost:4173', 'localhost', 'sales'],
  ['sales.app.wiglaf.example', 'app.wiglaf.example', 'sales'],
  ['sales.wiglaf.example', 'app.wiglaf.example', undefined],
  ['wiglaf.example', 'app.wiglaf.example', undefined],
  ['sales.example', 'sales.example', 'assistant'],
])('%s on a server of %s opens %s', (host, appDomain, id) => {
  expect(at(host, appDomain)).toBe(id);
});

const spec = readFileSync(new URL('../../../../SPEC.md', import.meta.url), 'utf8');
const table = /## 10\.1 Every block\n([\s\S]*?)\n## /.exec(spec)?.[1] ?? '';
const named = table
  .split('\n')
  .filter((line) => line.startsWith('| `'))
  .flatMap((line) => [...(line.split('|')[1] ?? '').matchAll(/`([a-z-]+)`/g)].map(([, id]) => id ?? ''));

it('the assistant has every block of 10.1 once, and sales only some of those', () => {
  expect(named.length).toBeGreaterThan(35);
  expect(assistant.blocks.map(({ id }) => id).sort()).toEqual([...named].sort());
  const some = sales.blocks.map(({ id }) => id);
  expect(new Set(some).size).toBe(some.length);
  expect(some.filter((id) => !named.includes(id))).toEqual([]);
});

it('each opens on a block it has, and its template is one that REC-1 names, of a block it has', () => {
  const templatesOfRecords = /\*\*REC-1\*\*.*?\*\*Check \(rule, B27\):\*\* (.*)/.exec(spec)?.[1];
  for (const { blocks, home, templates = [] } of [assistant, sales]) {
    const ids = blocks.map(({ id }) => id);
    expect(ids).toContain(home.replace('block:', ''));
    for (const template of templates) {
      const [block, name = 'none'] = template.split('/');
      expect(ids).toContain(block);
      expect(templatesOfRecords).toContain(name);
    }
  }
});
