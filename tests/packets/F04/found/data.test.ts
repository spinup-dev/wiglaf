// What the fakes keep and give back: pages, words, keys, and values that change behind a test's back.
import { expect, it } from 'vitest';
import type { Ref } from '../../../../contracts/protocol/ids.ts';
import type { SearchIndex, Vault } from '../../../../contracts/protocol/ports.ts';
import type { LiveScreen, Moment } from '../../../../contracts/protocol/screen.ts';
import type {
  Files,
  Memory,
  NetGuard,
  Redactor,
  ScreenChecker,
  WorkStore,
} from '../../../../contracts/protocol/services.ts';
import { openTestkit } from '../built.ts';
import { AGENT, bytes, fake, LANTERN, MEERA, MORNING, task } from './kit.ts';

const indexed = (n: number): Parameters<SearchIndex['put']>[0] => ({
  workspaceId: LANTERN,
  ref: `item://docs/doc/${n}` as Ref,
  title: `Offer ${n}`,
  blockId: 'docs',
  type: 'doc',
  updatedAt: MORNING,
  agentId: AGENT,
});
const who = { workspaceId: LANTERN, userId: MEERA, role: 'owner' } as const;

// API-5, and the cursor of SearchIndex.find in ports.ts. The fake gives no cursor and looks at none, so what's after the first page can't be reached.
it('gives every search result, page by page', async () => {
  const search = fake<SearchIndex>('SearchIndex');
  for (const n of [1, 2, 3, 4, 5]) await search.put(indexed(n));
  const seen: string[] = [];
  let cursor: string | undefined;
  for (let pages = 0; pages < 5; pages += 1) {
    const page = await search.find(who, 'offer', cursor === undefined ? { limit: 2 } : { limit: 2, cursor });
    seen.push(...page.rows.map((row) => row.title));
    cursor = page.cursor;
    if (cursor === undefined) break;
  }
  expect(seen.sort()).toEqual(['Offer 1', 'Offer 2', 'Offer 3', 'Offer 4', 'Offer 5']);
});

// KIT-2: the fake answers as the real thing. What a database gave, or was given, doesn't change when the caller changes its own copy.
// Here it does, so code that forgets to save passes its tests.
it('keeps a task as it was saved when the caller changes its own', async () => {
  const { tasks } = fake<WorkStore>('WorkStore');
  const mine = task('task-1');
  await tasks.put(mine);
  mine.title = 'Never saved';
  expect(await tasks.get(mine.id)).toMatchObject({ value: { title: 'Compare three venues' } });
});

it('keeps a task as it was saved when the reader changes what it got', async () => {
  const { tasks } = fake<WorkStore>('WorkStore');
  const { id } = task('task-1');
  await tasks.put(task('task-1'));
  const got = await tasks.get(id);
  if (!got.ok) throw new Error('The task must be there');
  got.value.status = 'resolved';
  expect(await tasks.get(id)).toMatchObject({ value: { status: 'working' } });
});

const remembered = {
  scope: 'workspace',
  topic: 'venues',
  content: 'Prefer sunlit halls',
  isGuess: false,
  source: 'you_said_it',
  privacy: 'private_no_train',
} as const;

it('keeps a memory as it was saved when the reader changes what it got', async () => {
  const memory = fake<Memory>('Memory');
  await memory.save(remembered);
  const [got] = await memory.find('halls', 1);
  if (!got) throw new Error('The memory must be there');
  got.content = 'Never fixed';
  expect((await memory.find('venues', 1))[0]?.content).toBe('Prefer sunlit halls');
});

it('keeps what was indexed when the caller changes its own', async () => {
  const search = fake<SearchIndex>('SearchIndex');
  const item = indexed(1);
  await search.put(item);
  item.title = 'Never put';
  expect((await search.find(who, 'offer', { limit: 5 })).rows).toHaveLength(1);
});

it('does not add to a list of versions that was already given', async () => {
  const files = fake<Files>('Files');
  const first = { ref: null, kind: 'doc', body: bytes('one'), privacy: 'private_no_train' } as const;
  const saved = await files.save(first);
  if (!saved.ok) throw new Error('The file must be saved');
  const read = await files.read(saved.value.ref);
  if (!read.ok) throw new Error('The file must be there');
  const before = await files.versions(read.value.artifact.id);
  await files.save({ ...first, ref: saved.value.ref, body: bytes('two') });
  expect(before.rows).toHaveLength(1);
});

// MEM-3: "Search finds it by word". The fake looks for the whole question as one piece. SearchIndex splits it.
it('finds a memory by its words, not only by an unbroken piece of it', async () => {
  const memory = fake<Memory>('Memory');
  await memory.save(remembered);
  expect(await memory.find('sunlit venues', 3)).toHaveLength(1);
});

// POL-3, POL-11 and INV-6. The fake changes nothing and finds nothing, so a key that's saved or sent passes every test that uses it.
const KEY = `sk-or-v1-${'a1b2'.repeat(16)}`;
it('takes a key out of a text and says where it was', () => {
  const cleaned = fake<Redactor>('Redactor').clean(`The key is ${KEY}.`);
  expect(cleaned.text).not.toContain(KEY);
  expect(cleaned.found.map((found) => found.kind)).toEqual(['key']);
});

it('takes a key out of a stream, also when it comes in two pieces', async () => {
  const stream = fake<Redactor>('Redactor').stream();
  const writer = stream.writable.getWriter();
  const write = (async () => {
    for (const piece of ['The key is ', KEY.slice(0, 20), KEY.slice(20), '.']) await writer.write(piece);
    await writer.close();
  })();
  let text = '';
  for await (const piece of stream.readable) text += piece;
  await write;
  expect(text).not.toContain(KEY);
});

// NET-1: all refused. The fake only looks at the protocol.
it.each(['http://127.0.0.1/', 'http://10.0.0.5/', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/'])(
  'does not call %s',
  async (url) => {
    const called = await fake<NetGuard>('NetGuard').fetch(url);
    expect(called).toMatchObject({ ok: false, error: { code: 'SSRF_BLOCKED' } });
  },
);

// Vault.begin in ports.ts: `again` is the connection that signs in again. The fake makes another one, and the first stays signed out.
it('signs the same connection in again', async () => {
  const vault = fake<Vault>('Vault');
  const signIn = async (again?: Parameters<Vault['disconnect']>[0]) => {
    const begun = await vault.begin({ ws: LANTERN, userId: MEERA, provider: 'google', ...(again ? { again } : {}) });
    if (!begun.ok) throw new Error('The sign-in must begin');
    const done = await vault.finish({ provider: 'google', state: begun.value.state, code: 'code' });
    if (!done.ok) throw new Error('The sign-in must finish');
    return done.value.id;
  };
  const first = await signIn();
  expect(await signIn(first)).toBe(first);
});

// ScreenChecker in services.ts and section 14.4: what has no fault is drawn. The fake gives no screen and no fault, so no live screen ever shows.
it('gives a screen back when it has no fault', () => {
  const screen: LiveScreen = {
    id: 'screen-1' as LiveScreen['id'],
    catalog: 'parts@1',
    why: 'opened',
    title: 'Unanswered vendors',
    queries: {},
    parts: [],
    chips: [],
    madeFrom: [],
    picks: {},
    privacy: 'private_no_train',
    madeBy: 'rules',
    madeAt: MORNING,
    kept: false,
  };
  const checked = fake<ScreenChecker>('ScreenChecker').check(screen, {} as Moment);
  expect(checked.screen === null && checked.faults.length === 0).toBe(false);
});

// contracts/protocol/client.ts, line 1: "packages/testkit a fakeClient(world)". The four hooks of every block need it.
it('has the fake client that client.ts names', async () => {
  expect((await openTestkit()).fakeClient).toEqual(expect.any(Function));
});
