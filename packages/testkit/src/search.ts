import type { Ref, SearchIndex } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert } from './expect.ts';
import { hasWords, Rows } from './rows.ts';
import { AGENT, USER, WS, WS_B } from './samples.ts';

type Item = Parameters<SearchIndex['put']>[0];

/** The port names an item's agent or base and not its owner, so a colleague finds what's someone's own. A guest finds nothing. */
export const fakeSearchIndex = (): SearchIndex => {
  const items = new Rows<Item>();
  return {
    put: async (item) => {
      items.put(`${item.workspaceId}\0${item.ref}`, item);
    },
    remove: async (ws, ref) => {
      items.remove(`${ws}\0${ref}`);
    },
    find: async (who, words, page) => {
      const found = items.page(
        (item) =>
          who.role !== 'guest' &&
          item.workspaceId === who.workspaceId &&
          hasWords(`${item.title} ${item.text ?? ''} ${item.line ?? ''}`, words),
        page,
      );
      const rows = found.rows.map(({ ref, title, type, text }) => ({
        ref,
        title,
        type,
        ...(text === undefined ? {} : { snippet: text }),
      }));
      return { ...found, rows };
    },
  };
};

export const searchIndexSuite: PortSuite<SearchIndex> = async (make) => {
  const search = await make();
  const refs = [1, 2, 3].map((n): Ref => `item://docs/doc/search-suite-${n}`);
  const item = { title: 'Glasshouse Venue Quote', text: 'Sunlight hall', blockId: 'docs', type: 'doc', updatedAt: 1 };
  for (const ref of refs) await search.put({ ...item, workspaceId: WS, ref, agentId: AGENT });
  const theirs: Ref = 'item://docs/doc/search-suite-other';
  await search.put({ ...item, workspaceId: WS_B, ref: theirs, agentId: AGENT });
  const who = { workspaceId: WS, userId: USER, role: 'owner' as const };
  const seen: Ref[] = [];
  for (let cursor: string | undefined, isMore = true; isMore; isMore = cursor !== undefined) {
    const page = await search.find(who, 'Glasshouse sunlight', { limit: 2, ...(cursor ? { cursor } : {}) });
    seen.push(...page.rows.map(({ ref }) => ref));
    cursor = page.cursor;
  }
  assert(!seen.includes(theirs), "SearchIndex.find must not find another workspace's things");
  assert(seen.length === 3 && refs.every((ref) => seen.includes(ref)), 'SearchIndex.find must give each once, by page');
  for (const ref of refs) await search.remove(WS, ref);
  assert((await search.find(who, 'Glasshouse', { limit: 10 })).rows.length === 0, 'SearchIndex.remove must remove');
};
