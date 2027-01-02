// BLK-1: turning a block off takes away its page, tools, tiles and results. Turning it on brings the same data back. For each block.
import { beforeEach, describe, expect, it } from 'vitest';
import type { AgentId, Ref } from '../../../packages/protocol/src/index.ts';
import { TASK, textOf, webDrawer } from './draw.ts';
import { holds, NOW, OTHER_WS, person, WS } from './fakes.ts';
import { MAIL, sampleBlocks } from './sample.ts';
import { fill, openWorld, type World } from './world.ts';

const BLOCKS = ['tasks', 'docs', 'records', 'mail'] as const;
type Id = (typeof BLOCKS)[number];
/** A command of each that a person may run at any time. */
const COMMAND = {
  tasks: { id: 'tasks.list', input: {} },
  docs: { id: 'docs.get', input: { ref: 'item://docs/doc/doc-1' } },
  records: { id: 'records.add', input: { baseId: 'base-customers', table: 'customers', values: { name: 'Kaveri' } } },
  mail: { id: 'mail.send', input: MAIL },
} as const;

describe('BLK-1', () => {
  let world: World;
  let items: Partial<Record<Id, Ref>>;
  beforeEach(async () => {
    world = await openWorld();
    for (const workspaceId of [WS, OTHER_WS]) {
      items = await fill(world, 'Lantern', person({ workspaceId }));
      for (const [blockId, ref] of Object.entries(items))
        await world.land.search.put({
          workspaceId,
          ref,
          title: `Lantern ${blockId}`,
          blockId,
          type: ref.split('/')[3] ?? '',
          updatedAt: NOW,
          agentId: 'agent-meera' as AgentId,
        });
    }
  });

  /** All that a person or a helper can see of a block. */
  const seen = async (id: Id, ws = WS) => {
    const { host } = world;
    const caller = person({ workspaceId: ws });
    const [ref, tools, settings] = [items[id], await host.tools(ws), await host.settings(ws)];
    const card = ref && (await host.card(caller, ref));
    return {
      page: await host.page(ws, `/${id}`),
      tools: tools.filter((tool) => tool.id.startsWith(`${id}.`)).map((tool) => tool.id),
      tile: card?.ok ? card.value : null,
      results: (await host.find(caller, 'Lantern', { limit: 20 })).rows.filter((row) => row.ref === ref),
      settings: settings.filter(({ blockId }) => blockId === id),
    };
  };
  const NOTHING = { page: null, tools: [], tile: null, results: [], settings: [] };

  it.each(BLOCKS)('%s goes away when it is off, and the same comes back when it is on', async (id) => {
    const before = await seen(id);
    expect(before.page).toEqual({ blockId: id, size: 'page' });
    expect(before.tools).toContain(COMMAND[id].id);
    if (items[id]) {
      expect(before.tile?.title).toContain('Lantern');
      expect(before.results).toHaveLength(1);
      expect(before.settings).toHaveLength(1);
    }
    const data = await holds(world.land, WS);

    world.land.turnOff(WS, id);
    expect(await seen(id)).toEqual(NOTHING);
    expect(await world.bus.run(person(), COMMAND[id].id, COMMAND[id].input, 'while-off')).toMatchObject({
      kind: 'failed',
    });
    // Off means hidden, not deleted.
    expect(await holds(world.land, WS)).toEqual(data);
    expect(world.land.approvals.rows(WS)).toEqual([]);

    world.land.turnOn(WS, id);
    expect(await seen(id)).toEqual(before);
  });

  it.each(BLOCKS)('%s, turned off, leaves the other blocks and the other workspace alone', async (id) => {
    const others = BLOCKS.filter((other) => other !== id);
    const look = async () => [await seen(id, OTHER_WS), ...(await Promise.all(others.map((other) => seen(other))))];
    const before = await look();
    world.land.turnOff(WS, id);
    expect(await look()).toEqual(before);
  });
});

describe('BLK-1, on the screen', () => {
  const Steps = () => 'STEPS';
  const screens = { tasks: { pages: {}, items: {}, slots: { steps: Steps } } };
  const look = async (isOn: boolean) => {
    const draw = await webDrawer();
    const blocks = sampleBlocks([]).filter(({ id }) => isOn || id !== 'tasks');
    const settings = draw.settings('docs', 'THE PAGE', { blocks });
    return {
      tile: textOf(draw.item(TASK.ref, 'tile', { blocks })),
      slot: textOf(draw.slot('steps', {}, { blocks, screens })),
      settings: textOf(settings),
      open: [...settings.matchAll(/<(\w+)[^>]*aria-current="page"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) =>
        textOf(m[2] ?? ''),
      ),
    };
  };

  it('a block that is off has no tile, fills no place and has no line in Settings', async () => {
    const [on, off] = [await look(true), await look(false)];
    expect(on.tile).toContain(TASK.title);
    expect(off.tile).not.toContain(TASK.title);
    expect([on.slot, off.slot]).toEqual(['STEPS', '']);
    expect(on.settings).toContain('Your tasks');
    expect(off.settings).not.toContain('Your tasks');
  });

  it('the frame of Settings lists the manifests in their order, marks the open one and holds its page', async () => {
    const { settings, open } = await look(true);
    const places = ['Your documents', 'Your tasks', 'Your customers'].map((title) => settings.indexOf(title));
    expect(Math.min(...places)).toBeGreaterThanOrEqual(0);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(settings).toContain('THE PAGE');
    // Mail has no page there.
    expect(settings).not.toContain('Mail');
    expect(open).toEqual(['Your documents']);
  });
});
