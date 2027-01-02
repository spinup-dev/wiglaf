// The client's half of WIR-1, WIR-3 and WIR-4, and what CLI-1 stands on: no event and no word of an answer is lost or doubled, whatever the line does.
import { expect, it } from 'vitest';
import type { ServerEvent, StoredEvent } from '../../../packages/protocol/src/index.ts';
import { listen, opened, resumesOf, type Stage, settle } from './kit.ts';
import { delta, id, MINUTE, SECOND, snapshot } from './people.ts';

const TASK = id<'task'>('task-1');
const changed = { type: 'task_updated', taskId: TASK, status: 'working' } as const;
const tell = (on: Stage, times: number): void => {
  for (let n = 0; n < times; n += 1) on.agent.tell(changed);
};
/** An event with a number of the test's own choosing. */
const numbered = (seq: number) => ({ ...changed, seq, at: 0 }) as const;
/** What a chat shows after these events: the pieces one after the other, and a snapshot in place of all before it. */
const shown = (events: ServerEvent[]): string =>
  events.reduce((text, event) => {
    if (event.type === 'token_delta') return text + event.delta;
    if (event.type === 'text_restart') return text.slice(0, event.keep);
    if (event.type !== 'message_snapshot') return text;
    return event.body.map((part) => (part.kind === 'text' ? part.text : '')).join('');
  }, '');

const PIECES = Array.from({ length: 60 }, (_, n) => (n % 7 === 3 ? `Zoë ${n} 🙂 ` : `word${n} `));
/** The server writes an answer, piece by piece, whether or not anyone listens. */
const write = (on: Stage, pieces: string[]): void => {
  for (const piece of pieces) {
    const text = shown([on.agent.writing ?? snapshot('')]) + piece;
    on.agent.writing = snapshot(text);
    on.agent.live(delta(piece));
  }
};

it('gives each event once and in order, before a cut, during it and after it', async () => {
  const on = await opened();
  const heard = listen(on.client);
  tell(on, 3);
  on.server.cut();
  tell(on, 4);
  await on.clock.pass(MINUTE);
  tell(on, 2);
  await settle();
  expect(heard.seqs()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(resumesOf(on.agent).at(-1)).toBe(3);
});

it('passes over an event it already gave', async () => {
  const on = await opened();
  const heard = listen(on.client);
  tell(on, 2);
  on.agent.live(numbered(2));
  on.agent.live(numbered(1));
  tell(on, 1);
  await settle();
  expect(heard.seqs()).toEqual([1, 2, 3]);
});

it('asks for what a hole in the numbers left out, and gives it in its place', async () => {
  const on = await opened();
  const heard = listen(on.client);
  tell(on, 1);
  // The server dropped 2 on the way to this line, and 3 arrives.
  on.agent.seq = 2;
  on.agent.events.push(numbered(2));
  tell(on, 1);
  await on.clock.pass(SECOND);
  expect(heard.seqs()).toEqual([1, 2, 3]);
});

it('goes on after a hole that has nothing in it, and asks about it only once', async () => {
  const on = await opened();
  const heard = listen(on.client);
  tell(on, 1);
  const before = resumesOf(on.agent).length;
  // A chat was deleted, and its rows went with it.
  on.agent.seq = 5;
  tell(on, 2);
  await on.clock.pass(5 * MINUTE);
  expect(heard.seqs()).toEqual([1, 6, 7]);
  expect(resumesOf(on.agent).length - before).toBeLessThanOrEqual(1);
});

it('shows an answer to the letter, cut off at 30 different points', async () => {
  const on = await opened();
  const heard = listen(on.client);
  for (let cut = 0; cut < 30; cut += 1) {
    write(on, PIECES.slice(cut * 2, cut * 2 + 1));
    on.server.cut();
    write(on, PIECES.slice(cut * 2 + 1, cut * 2 + 2));
    await on.clock.pass(MINUTE);
    expect(shown(heard.events), `after cut ${cut + 1}`).toBe(PIECES.slice(0, cut * 2 + 2).join(''));
  }
});

it('hears nothing more from a line that it gave up', async () => {
  const on = await opened();
  const heard = listen(on.client);
  const [old] = [...on.agent.lines];
  await on.stumble();
  old?.listener.heard(JSON.stringify(delta('said twice ')));
  old?.listener.heard(JSON.stringify(numbered(9)));
  old?.listener.closed(1006);
  tell(on, 1);
  await on.clock.pass(MINUTE);
  expect(shown(heard.events)).toBe('');
  expect(heard.seqs()).toEqual([1]);
  expect(on.server.openLines).toBe(1);
});

it('passes over what it cannot read, and goes on', async () => {
  const on = await opened();
  const heard = listen(on.client);
  const [line] = [...on.agent.lines];
  const say = (text: string): void => line?.listener.heard(text);
  say('{"type":"token_delta","turnId":"turn-1","mess');
  say('null');
  say(JSON.stringify({ type: 'token_delta', turnId: 'turn-1', messageId: 'message-1', delta: 7 }));
  // Two that a later version stored: a type nobody here knows, and a field nobody here knows.
  const later = [{ type: 'something_new', seq: 1, at: 0 } as unknown as StoredEvent, { ...numbered(2), isNew: true }];
  on.agent.events.push(...later);
  on.agent.seq = 2;
  for (const event of later) on.agent.live(event);
  tell(on, 1);
  await on.clock.pass(SECOND);
  expect(heard.events.filter((event) => event.type === 'token_delta')).toEqual([]);
  expect(heard.seqs().filter((seq) => seq > 1)).toEqual([2, 3]);
  expect(on.client.connection().line).toBe('online');
});

it('starts again from now when it is more than 500 events behind', async () => {
  const on = await opened();
  const heard = listen(on.client);
  tell(on, 2);
  await on.fly();
  tell(on, 501);
  await on.land();
  expect(heard.events.filter((event) => event.type === 'reload_needed')).toHaveLength(1);
  tell(on, 1);
  await on.stumble();
  tell(on, 1);
  await settle();
  // It went on from 503, so nothing of before came again and it never had to start over.
  expect(heard.events.filter((event) => event.type === 'reload_needed')).toHaveLength(1);
  expect(heard.seqs()).toEqual([1, 2, 504, 505]);
});

it('takes a new token when the old one has run out, and misses nothing', async () => {
  const on = await opened();
  const heard = listen(on.client);
  const tokens = () => on.server.asked.filter((asked) => asked.endsWith('/actor-token')).length;
  await on.clock.pass(16 * MINUTE);
  // The actor ends the line itself when the token ends.
  on.server.cut(4401);
  tell(on, 2);
  await on.clock.pass(MINUTE);
  tell(on, 1);
  await settle();
  expect(heard.seqs()).toEqual([1, 2, 3]);
  expect(tokens()).toBeGreaterThanOrEqual(2);
  expect(on.server.openLines).toBe(1);
});

it('says that it is offline when nothing gets through, also when the device says it has a connection', async () => {
  const on = await opened();
  expect(on.client.connection().line).toBe('online');
  on.server.isUp = false;
  on.server.cut();
  await on.clock.pass(MINUTE);
  expect(on.client.connection().line).toBe('offline');
  const before = on.server.tries;
  await on.clock.pass(10 * MINUTE);
  // It keeps trying, and leaves the battery and the server in peace.
  expect(on.server.tries - before).toBeGreaterThan(0);
  expect(on.server.tries - before).toBeLessThan(200);
  on.server.isUp = true;
  await on.clock.pass(2 * MINUTE);
  expect(on.client.connection().line).toBe('online');
});

it('tells a listener nothing more once it has stopped listening', async () => {
  const on = await opened();
  const events: ServerEvent[] = [];
  const stop = on.client.on((event) => events.push(event));
  tell(on, 1);
  await settle();
  stop();
  tell(on, 1);
  await settle();
  expect(events.filter((event) => event.type === 'task_updated')).toHaveLength(1);
});

it('opens no line after it was closed', async () => {
  const on = await opened();
  await on.client.close();
  expect(on.server.openLines).toBe(0);
  const before = on.server.tries;
  await on.clock.pass(10 * MINUTE);
  expect(on.server.tries).toBe(before);
});
