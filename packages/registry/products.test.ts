// What has to hold for every file in products/, also for one that's added later.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { collect } from './gen.ts';
import { products } from './index.ts';

const ROOT = new URL('../../', import.meta.url);
const plan = JSON.parse(readFileSync(new URL('build/packets.json', ROOT), 'utf8')) as { packets: { owns: string[] }[] };
const planned = plan.packets
  .flatMap(({ owns }) => owns)
  .flatMap((folder) => /^packages\/blocks\/([^/]+)$/.exec(folder)?.[1] ?? []);

describe.each(products)('the product $id', ({ id, definition }) => {
  const ids = definition.blocks.map((block) => block.id);

  test('is named after its file', () => {
    expect(definition.id).toBe(id);
  });
  test('names each block once, and only blocks that the plan has', () => {
    expect(ids).toEqual([...new Set(ids)]);
    expect(ids.filter((block) => !planned.includes(block))).toEqual([]);
  });
  test('has what nobody can do without: a way in, a yes, and settings', () => {
    expect(ids).toEqual(expect.arrayContaining(['sign-in', 'approvals', 'settings', 'privacy']));
  });
  test('opens on a block of its own', () => {
    expect(ids).toContain(definition.home.replace(/^block:/, ''));
  });
  test('has the page of the morning brief only when it makes one', () => {
    expect(ids.includes('brief')).toBe(definition.brief);
  });
  test('leaves the domain to the setting', () => {
    expect(definition.hosts.length).toBeGreaterThan(0);
    for (const host of definition.hosts) expect(host).toMatch(/^([a-z0-9-]+\.)?\{\$APP_DOMAIN\}$/);
  });
});

test('no two products answer on one address, and none on the one of the website', () => {
  const hosts = products.flatMap(({ definition }) => definition.hosts);
  expect(hosts).toEqual([...new Set(hosts)]);
  expect(hosts).not.toContain('www.{$APP_DOMAIN}');
});

test('the list that was made is the one the folders give', () => {
  const found = collect(fileURLToPath(ROOT));
  expect(products.map(({ id, path }) => ({ id, path }))).toEqual(found.products);
});
