// BLK-6: the same block kit works in the assistant and sales products with no kit change.
// The product is only a ProductDefinition: which blocks, pinned, home and layout.
// The same manifest array serves both; the product filters pages, tools and settings.
import { describe, expect, it } from 'vitest';
import type { ProductDefinition } from '../../../packages/protocol/src/index.ts';
import { sampleBlocks, setupWorld, type World } from './harness.ts';
import { makeProbes, ASSISTANT_PRODUCT, SALES_PRODUCT } from './sample.ts';
import { personCaller, userId, wsId } from './fakes.ts';
import { SALES_BASE } from './sample-records.ts';

const WS_A = wsId('ws-blk6-assistant');
const WS_B = wsId('ws-blk6-sales');
const MEERA = userId('user-meera');

const twoProducts = async (): Promise<{ assistant: World; sales: World; products: ProductDefinition[] }> => {
  // One block set, shared unchanged, for both products.
  const blocks = sampleBlocks(makeProbes());
  const assistant = await setupWorld(WS_A, { product: ASSISTANT_PRODUCT, blocks });
  const sales = await setupWorld(WS_B, { product: SALES_PRODUCT, blocks });
  return { assistant, sales, products: [ASSISTANT_PRODUCT, SALES_PRODUCT] };
};

describe('BLK-6, assistant and sales run on one unchanged block kit', () => {
  it('runs the same commands with the same results in both products', async () => {
    const { assistant, sales } = await twoProducts();
    const callerA = personCaller(WS_A, MEERA);
    const callerB = personCaller(WS_B, MEERA);
    const taskInput = { title: 'Same venue task', start: true };

    const taskA = await assistant.bus.run(callerA, 'tasks.create', taskInput, 'k6-task');
    const taskB = await sales.bus.run(callerB, 'tasks.create', taskInput, 'k6-task');
    expect(taskA.kind).toBe('done');
    expect(taskB).toEqual(taskA);

    const recInput = { baseId: SALES_BASE, table: 'customers', values: { name: 'Same customer' } };
    const recA = await assistant.bus.run(callerA, 'records.add', recInput, 'k6-rec');
    const recB = await sales.bus.run(callerB, 'records.add', recInput, 'k6-rec');
    expect(recA.kind).toBe('done');
    expect(recB).toEqual(recA);

    const listA = await assistant.bus.run(callerA, 'tasks.list', {}, 'k6-list');
    const listB = await sales.bus.run(callerB, 'tasks.list', {}, 'k6-list');
    expect(listB).toEqual(listA);
  });

  it('composes pages, tools and ordered settings from each product block list', async () => {
    const { assistant, sales } = await twoProducts();

    expect(assistant.host.product?.id).toBe('assistant');
    expect(sales.host.product?.id).toBe('sales');
    expect(assistant.host.product?.home).toBe('today');
    expect(sales.host.product?.home).toBe('block:records');

    // Assistant has all four sample blocks.
    expect(await assistant.host.pageFor(WS_A, '/tasks')).not.toBeNull();
    expect(await assistant.host.pageFor(WS_A, '/docs')).not.toBeNull();
    expect(await assistant.host.pageFor(WS_A, '/records')).not.toBeNull();
    expect(await assistant.host.pageFor(WS_A, '/mail')).not.toBeNull();
    const toolsA = await assistant.host.toolsFor(WS_A);
    for (const id of ['tasks.list', 'docs.get', 'records.add', 'mail.send']) {
      expect(toolsA.some((tool) => tool.id === id), id).toBe(true);
    }
    expect((await assistant.host.settingsFor(WS_A)).map((s) => s.blockId)).toEqual(['docs', 'tasks', 'records']);

    // Sales is records, tasks, mail: no docs page, tool or settings entry.
    expect(await sales.host.pageFor(WS_B, '/records')).not.toBeNull();
    expect(await sales.host.pageFor(WS_B, '/tasks')).not.toBeNull();
    expect(await sales.host.pageFor(WS_B, '/mail')).not.toBeNull();
    expect(await sales.host.pageFor(WS_B, '/docs')).toBeNull();
    const toolsB = await sales.host.toolsFor(WS_B);
    for (const id of ['records.add', 'tasks.list', 'mail.send']) {
      expect(toolsB.some((tool) => tool.id === id), id).toBe(true);
    }
    expect(toolsB.some((tool) => tool.id.startsWith('docs.'))).toBe(false);
    expect((await sales.host.settingsFor(WS_B)).map((s) => s.blockId)).toEqual(['tasks', 'records']);
  });

  it('only names blocks the kit registers, and keeps the products as plain definitions', async () => {
    const { assistant, sales, products } = await twoProducts();
    const known = new Set([...assistant.blocks, ...sales.blocks].map((block) => block.id));
    for (const product of products) {
      for (const entry of product.blocks) {
        expect(known.has(entry.id), `${product.id} names unknown block ${entry.id}`).toBe(true);
      }
      // A product carries no implementation: it is plain JSON composition data.
      expect(JSON.parse(JSON.stringify(product))).toEqual(product);
      expect(product.hosts.length).toBeGreaterThan(0);
      expect(product.blocks.length).toBeGreaterThan(0);
    }
    expect(SALES_PRODUCT.blocks.some((b) => b.id === 'docs')).toBe(false);
    expect(SALES_PRODUCT.home).toBe('block:records');
    expect(ASSISTANT_PRODUCT.blocks.filter((b) => b.pinned).map((b) => b.id)).toEqual(['tasks', 'docs']);
  });
});
