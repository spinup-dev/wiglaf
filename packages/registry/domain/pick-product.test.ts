import { expect, test } from 'vitest';
import { assistant } from '../../../products/assistant.ts';
import { sales } from '../../../products/sales.ts';
import { pickProduct } from './pick-product.ts';

const appDomain = 'App.Example';
const idAt = (host: string): string | undefined => pickProduct([assistant, sales], { host, appDomain })?.id;

test.each([
  ['app.example', 'assistant'],
  ['sales.app.example', 'sales'],
  ['SALES.App.Example', 'sales'],
  ['sales.app.example:8443', 'sales'],
  ['app.example.', 'assistant'],
  ['app.example.:443', 'assistant'],
])('%s is the %s product', (host, id) => {
  expect(idAt(host)).toBe(id);
});

test.each(['www.app.example', 'other.app.example', 'sales.app.example.evil', 'notapp.example', 'app.example:', ''])(
  'no product answers on "%s"',
  (host) => {
    expect(idAt(host)).toBeUndefined();
  },
);

test('a product answers on each of its addresses', () => {
  const two = { ...sales, hosts: ['crm.{$APP_DOMAIN}', 'sales.{$APP_DOMAIN}'] };
  for (const host of ['crm.app.example', 'sales.app.example']) {
    expect(pickProduct([assistant, two], { host, appDomain })).toBe(two);
  }
});
