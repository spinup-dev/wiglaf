// BLK-5: everything exports, and deleting the workspace deletes it. Export, delete, and look in every store the manifests name.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ref } from '../../../packages/protocol/src/index.ts';
import { holds, OTHER_WS, person, WS } from './fakes.ts';
import { fill, openWorld, type World } from './world.ts';

const EMPTY = { files: [], base: [], platform: [] };

describe('BLK-5', () => {
  let world: World;
  let items: Record<'tasks' | 'docs' | 'records', Ref>;
  beforeEach(async () => {
    world = await openWorld();
    items = await fill(world, 'Lantern');
    await fill(world, 'Stranger', person({ workspaceId: OTHER_WS }));
  });

  const exported = async () => {
    const answer = await world.host.exportAll(person());
    expect(answer).toMatchObject({ ok: true });
    return answer.ok ? [...answer.value.blocks].sort((a, b) => a.id.localeCompare(b.id, 'en')) : [];
  };

  it('exports each item of each store, with the kinds of file it can become', async () => {
    const data = await holds(world.land, WS);
    expect(await exported()).toEqual([
      { id: 'docs', items: [{ ref: items.docs, as: ['docx', 'pdf', 'md'], body: data.files[0]?.body }] },
      { id: 'mail', items: [] },
      { id: 'records', items: [{ ref: items.records, as: ['csv', 'xlsx'], body: data.base[0]?.body }] },
      { id: 'tasks', items: [{ ref: items.tasks, as: ['md'], body: data.platform[0]?.body }] },
    ]);
  });

  it('exports nothing of another workspace', async () => {
    const text = JSON.stringify(await exported());
    expect(text).toContain('Lantern');
    expect(text).not.toContain('Stranger');
  });

  it('exports and deletes a block that is off too', async () => {
    const before = await exported();
    for (const id of ['tasks', 'docs', 'records']) world.land.turnOff(WS, id);
    expect(await exported()).toEqual(before);
    expect(await world.host.deleteAll(person())).toMatchObject({ ok: true });
    expect(await holds(world.land, WS)).toEqual(EMPTY);
  });

  it('deletes all of the workspace, and nothing of another', async () => {
    const other = await holds(world.land, OTHER_WS);
    expect(await world.host.deleteAll(person())).toEqual({ ok: true, value: { deleted: 3 } });
    expect(await holds(world.land, WS)).toEqual(EMPTY);
    expect(await holds(world.land, OTHER_WS)).toEqual(other);
    for (const ref of Object.values(items)) expect(await world.host.card(person(), ref)).toMatchObject({ ok: false });
  });

  it.each(['admin', 'member', 'guest'] as const)('%s may not delete the workspace', async (role) => {
    const before = await holds(world.land, WS);
    expect(await world.host.deleteAll(person({ role }))).toMatchObject({ ok: false, error: { code: 'NOT_ALLOWED' } });
    expect(await holds(world.land, WS)).toEqual(before);
  });
});
