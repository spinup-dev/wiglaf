// What goes up as it is: a file, a sound, and the start of signing in to another app. They have no place in the line, so they're routes.
import { expect, it } from 'vitest';
import type { Answered, Asked } from './built.ts';
import { inWorkspace, openDoorWith, settle, stage, watched } from './kit.ts';
import { LANTERN } from './people.ts';

const FILE = new Blob(['a,b\n1,2\n'], { type: 'text/csv' });
/** Opens the client with one route answered by the test. */
const withRoute = async (ending: string, answer: Answered) => {
  const on = stage();
  const seen: Asked[] = [];
  const needs = on.needs();
  const client = await openDoorWith({
    ...needs,
    ask: (asked) => {
      if (!asked.path.endsWith(ending)) return needs.ask(asked);
      seen.push(asked);
      asked.progress?.(0.5);
      return Promise.resolve(answer);
    },
  });
  await settle();
  return { client, seen };
};
const headersOf = (asked: Asked | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(asked?.headers ?? {}).map(([name, value]) => [name.toLowerCase(), value]));

it('sends a file as it is, with its name, its type and a key, and says how far it is', async () => {
  const kept = { ref: 'item://files/file/1', name: 'गिनती.csv', type: 'text/csv', bytes: 8 };
  const { client, seen } = await withRoute('/uploads', { status: 201, body: kept });
  const shares: number[] = [];
  const answer = await client.upload(FILE, 'गिनती.csv', (share) => shares.push(share));
  expect(answer).toEqual({ kind: 'done', output: kept });
  expect(seen).toHaveLength(1);
  expect(seen[0]).toMatchObject({ method: 'POST', path: `${inWorkspace(LANTERN)}uploads` });
  expect(seen[0]?.body).toBe(FILE);
  expect(headersOf(seen[0])).toMatchObject({
    'content-type': 'text/csv',
    'x-file-name': encodeURIComponent('गिनती.csv'),
    'idempotency-key': expect.stringMatching(/./),
  });
  expect(shares).toContain(0.5);
});

it('gives the reason when a file is refused', async () => {
  const { client } = await withRoute('/uploads', { status: 415, body: { error: { code: 'BAD_INPUT' } } });
  expect(await client.upload(FILE, 'a.csv')).toMatchObject({ kind: 'failed', error: { code: 'BAD_INPUT' } });
});

it('refuses a file of more than 30 MB before it leaves', async () => {
  const { client, seen } = await withRoute('/uploads', { status: 413, body: { error: { code: 'BAD_INPUT' } } });
  const big = new Blob([new Uint8Array(30 * 1024 * 1024 + 1)]);
  expect(await client.upload(big, 'film.mov')).toMatchObject({ kind: 'failed' });
  expect(seen).toEqual([]);
});

it('turns a sound into words', async () => {
  const { client, seen } = await withRoute('/speech', { status: 200, body: { text: 'remind me' } });
  const sound = new Blob(['sound'], { type: 'audio/webm' });
  expect(await client.write(sound)).toEqual({ kind: 'done', output: { text: 'remind me' } });
  expect(seen[0]?.body).toBe(sound);
});

it('gives the address to sign in to another app', async () => {
  const url = 'https://accounts.example/sign-in';
  const { client, seen } = await withRoute('/connections/google/start', { status: 200, body: { url } });
  expect(await client.connect('google', 'connection-1')).toEqual({ kind: 'done', output: { url } });
  expect(seen[0]?.body).toEqual({ again: 'connection-1' });
});

it('fails, and does not wait, without a connection', async () => {
  const on = stage();
  const client = await on.open();
  await on.fly();
  const sent = [client.upload(FILE, 'a.csv'), client.write(FILE), client.connect('google')].map(watched);
  await on.clock.pass(1000);
  for (const seen of sent) expect(seen).toMatchObject({ state: 'kept', value: { kind: 'failed' } });
});
