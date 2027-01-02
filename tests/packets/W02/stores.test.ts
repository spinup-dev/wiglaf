// The phone's store keeps what the client gives it, also over a restart, and keeps all of a change or none of it.
import { afterEach, expect, it } from 'vitest';
import { openPhoneDoor, type PhoneDatabase } from './built.ts';
import { type OpenPhoneDatabase, phoneDatabase } from './phone-database.ts';

const databases: OpenPhoneDatabase[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.throwAway();
});
const opened = async () => {
  const { phoneStore } = await openPhoneDoor();
  const database = phoneDatabase();
  databases.push(database);
  return { database, store: phoneStore(database), again: () => phoneStore(database) };
};

it('gives back what was written, and says null for what is not there', async () => {
  const { store, again } = await opened();
  await store.write({ 'a/1': "it's नमस्ते 🙂", 'a/2': '' });
  expect(await store.read('a/1')).toBe("it's नमस्ते 🙂");
  expect(await store.read('a/2')).toBe('');
  expect(await store.read('b')).toBeNull();
  expect([...(await again().keys())].sort()).toEqual(['a/1', 'a/2']);
});

it('changes, takes away and adds in one go', async () => {
  const { store } = await opened();
  await store.write({ one: '1', two: '2' });
  await store.write({ one: null, two: 'II', three: '3' });
  expect(await Promise.all(['one', 'two', 'three'].map(store.read))).toEqual([null, 'II', '3']);
});

it('keeps none of a change that breaks in the middle', async () => {
  const { phoneStore } = await openPhoneDoor();
  const database = phoneDatabase();
  databases.push(database);
  let isBroken = false;
  const breaking: PhoneDatabase = {
    ...database,
    runAsync: async (source, params) => {
      if (isBroken && params.includes('second')) throw new Error('the disk is full');
      return database.runAsync(source, params);
    },
  };
  const store = phoneStore(breaking);
  await store.write({ first: 'old', second: 'old' });
  isBroken = true;
  await expect(store.write({ first: 'new', second: 'new' })).rejects.toThrow();
  isBroken = false;
  expect(await Promise.all(['first', 'second'].map(store.read))).toEqual(['old', 'old']);
});

it('takes many changes at the same moment', async () => {
  const { store } = await opened();
  await Promise.all(Array.from({ length: 40 }, (_, n) => store.write({ [`k${n}`]: String(n), shared: String(n) })));
  expect(await store.keys()).toHaveLength(41);
});

it('is empty after clear(), and can be used again', async () => {
  const { store } = await opened();
  await store.write({ one: '1' });
  await store.clear();
  expect(await store.keys()).toEqual([]);
  await store.write({ two: '2' });
  expect(await store.read('two')).toBe('2');
});
