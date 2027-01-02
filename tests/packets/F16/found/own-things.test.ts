// Fault in packages/testkit/world: make/computers.ts, make/channels.ts, make/files.ts and make/people.ts make the same
// list for everyone. Rules: SPEC.md DAT-11 (a colleague reads none of a person's private connections and devices),
// section 6.6 ("A channel starts as the maker's alone"), and section 4 ("Private unless someone said otherwise").
import { describe, expect, it } from 'vitest';
import { ask, COLLEAGUES, worldAt } from './ask.ts';

describe.each(COLLEAGUES)('what is Meera’s alone, asked as %s', (as) => {
  const world = worldAt('09:10', as);

  it('has no MacBook of hers', () => {
    const own = ask(world, 'computers.list', {}).computers.filter(({ place }) => place === 'own');
    expect(own.map(({ name }) => name)).toEqual([]);
    expect(ask(world, 'search.find', { words: 'MacBook' }).items).toEqual([]);
  });

  it('has no channel that they are not in', () => {
    const closed = ask(world, 'rooms.list', {}).filter(({ people }) => !people.some(({ name }) => name === as));
    expect(closed.map(({ name }) => name)).toEqual([]);
  });

  it('has no morning brief, which is written from her mail and calendar', () => {
    const files = ask(world, 'library.list', {}).rows.map(({ title }) => title);
    expect(files).not.toContain('Morning brief');
  });

  it('names none of her private connections, also not inside a helper or a channel', () => {
    const hers = worldAt('09:10', 'Meera').connections.filter(({ visibility }) => visibility === 'private');
    expect(hers.length).toBeGreaterThan(0);
    const all = JSON.stringify(world);
    expect(hers.filter(({ id }) => all.includes(id)).map(({ name }) => name)).toEqual([]);
  });
});
