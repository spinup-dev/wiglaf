import type { Memory, MemoryId, MemoryItem } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { hasWords, Rows } from './rows.ts';

export const fakeMemory = (options: Timed = {}): Memory => {
  const now = nowOf(options);
  const items = new Rows<MemoryItem>();
  let made = 0;
  return {
    find: async (words, limit, about) =>
      items
        .all(
          (item) =>
            hasWords(`${item.topic} ${item.content}`, words.trim()) &&
            (about?.helperId === undefined || item.helperId === about.helperId),
        )
        .slice(0, limit),
    save: async (item) => {
      made += 1;
      const id = `mem-${made}` as MemoryId;
      return ok(items.put(id, { ...item, id, createdAt: now(), updatedAt: now() }));
    },
    fix: async (id, content) => {
      const found = items.get(id);
      return found ? ok(items.put(id, { ...found, content, updatedAt: now() })) : fail('NOT_FOUND', 'memory not found');
    },
    forget: async (id) => (items.remove(id) ? okVoid() : fail('NOT_FOUND', 'memory not found')),
  };
};

export const memorySuite: PortSuite<Memory> = async (make) => {
  const memory = await make();
  const saved = expectOk(
    await memory.save({
      scope: 'workspace',
      topic: 'venues',
      content: 'Prefer sunlit halls',
      isGuess: false,
      source: 'you_said_it',
      privacy: 'private_no_train',
    }),
    'Memory.save',
  );
  const isFound = async (words: string): Promise<boolean> =>
    (await memory.find(words, 10)).some(({ id }) => id === saved.id);
  assert(await isFound('sunlit venues'), 'Memory.find must find the saved memory by its words');
  const fixed = expectOk(await memory.fix(saved.id, 'Prefer quiet sunlit halls'), 'Memory.fix');
  assert(fixed.content === 'Prefer quiet sunlit halls', 'Memory.fix must change the content');
  expectOk(await memory.forget(saved.id), 'Memory.forget');
  assert(!(await isFound('sunlit')), 'Memory.forget must remove the memory');
  expectErr(await memory.fix(saved.id, 'again'), 'NOT_FOUND', 'Memory.fix after forget');
};
