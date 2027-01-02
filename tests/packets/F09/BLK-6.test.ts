// BLK-6: a block works in two products with no change: assistant and sales. The same manifests, over the same workspace.
import { describe, expect, it } from 'vitest';
import type { ProductDefinition } from '../../../packages/protocol/src/index.ts';
import { makeLand, person, WS } from './fakes.ts';
import { ASSISTANT, BASE, MAIL, SALES } from './sample.ts';
import { fill, openWorld, type World } from './world.ts';

const SHARED = ['tasks', 'records', 'mail'];
const INPUTS = [
  ['tasks.create', { title: 'Call the florist', start: true }],
  ['tasks.list', {}],
  ['records.add', { baseId: BASE, table: 'customers', values: { name: 'Kaveri Textiles' } }],
  ['mail.send', MAIL],
] as const;

describe('BLK-6', () => {
  /** What one product makes of the shared blocks: their answers, pages, tools, cards and settings. */
  const allOf = async (product: ProductDefinition) => {
    const world = await openWorld({ product });
    const items = await fill(world, 'Lantern');
    const answers = [];
    for (const [id, input] of INPUTS) answers.push(await world.bus.run(person(), id, input, id));
    return {
      answers,
      pages: await Promise.all(SHARED.map((id) => world.host.page(WS, `/${id}`))),
      tools: (await world.host.tools(WS)).map(({ id }) => id).filter((id) => !/^(docs|commands)\./.test(id)),
      cards: [await world.host.card(person(), items.tasks), await world.host.card(person(), items.records)],
      settings: (await world.host.settings(WS)).filter(({ blockId }) => blockId !== 'docs'),
    };
  };

  it('each shared block does and shows the same in both', async () => {
    const [assistant, sales] = [await allOf(ASSISTANT), await allOf(SALES)];
    expect(assistant.answers.map(({ kind }) => kind)).toEqual(['done', 'done', 'done', 'waiting']);
    expect(assistant.pages).toEqual(SHARED.map((blockId) => ({ blockId, size: 'page' })));
    expect(assistant.cards).toMatchObject([{ ok: true }, { ok: true }]);
    expect({ ...sales, tools: [...sales.tools].sort() }).toEqual({
      ...assistant,
      tools: [...assistant.tools].sort(),
    });
  });

  it("a product has only the blocks on its list, and the others' data stays", async () => {
    const land = makeLand();
    const open = (product: ProductDefinition): Promise<World> => openWorld({ land, product });
    const [assistant, sales] = [await open(ASSISTANT), await open(SALES)];
    const { docs, tasks } = await fill(assistant, 'Lantern');

    expect(await sales.host.page(WS, '/docs')).toBeNull();
    expect((await sales.host.tools(WS)).filter(({ id }) => id.startsWith('docs.'))).toEqual([]);
    expect((await sales.host.settings(WS)).map(({ blockId }) => blockId)).toEqual(['tasks', 'records']);
    expect(await sales.host.card(person(), docs)).toMatchObject({ ok: false });
    expect(await sales.bus.run(person(), 'docs.get', { ref: docs }, 'read-1')).toMatchObject({ kind: 'failed' });

    // What was made in one is there in the other.
    expect(await sales.host.card(person(), tasks)).toMatchObject({ ok: true, value: { title: 'Lantern task' } });
    expect((await assistant.host.settings(WS)).map(({ blockId }) => blockId)).toEqual(['docs', 'tasks', 'records']);
    expect(await assistant.host.card(person(), docs)).toMatchObject({ ok: true });
  });
});
