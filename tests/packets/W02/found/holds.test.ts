// What was tried without a screen, and held.
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { DONE } from '../actor.ts';
import { doorAt, PACKAGE } from '../built.ts';
import { inWorkspace, listen, opened, PRIVATE_WORDS, settle, stage, textsOf, turn, watched, yes } from '../kit.ts';
import { contactsOf, delta, HOME, id, KIRAN, LANTERN, MARK, MINUTE, SECOND } from '../people.ts';
import { keptOn, mortal, openWith } from './kit.ts';

const FIND = { words: 'kiran' };
const yesesAt = (did: readonly { what: string }[]): number =>
  did.filter(({ what }) => what === 'decide_approval').length;

it.each([true, false])('leaves nothing when everything is under way at once, with a connection: %s', async (isUp) => {
  const on = stage();
  const needs = on.needs();
  let arrive = (): void => undefined;
  const upload = new Promise<void>((go) => (arrive = go));
  const ask: typeof needs.ask = async (asked) => {
    if (!asked.path.endsWith('/uploads')) return needs.ask(asked);
    await upload;
    return { status: 200, body: { ref: KIRAN, name: MARK, type: 'image/png', bytes: 3 } };
  };
  const client = await openWith({ ...needs, ask });
  await on.clock.pass(SECOND);
  on.agent.decide = () => ({ kind: 'done', output: contactsOf(LANTERN) });
  const { events } = listen(client);
  on.agent.live(delta(MARK));
  on.agent.isHolding = true;
  const all = [
    client.send(turn(PRIVATE_WORDS)),
    client.read('contacts.find', FIND),
    client.upload(new Blob(['abc']), MARK),
  ].map(watched);
  await settle();
  if (!isUp) await on.fly();
  await client.signOut().catch(() => undefined);
  const heard = events.length;
  on.agent.live(delta(MARK));
  on.agent.release();
  arrive();
  await on.clock.pass(10 * MINUTE);
  expect(await keptOn(on)).not.toContain(MARK);
  expect(events).toHaveLength(heard);
  expect(JSON.stringify([all.map(({ value, error }) => value ?? error), client.connection()])).not.toContain(MARK);
  expect([all.map(({ state }) => state), on.server.openLines]).toEqual([['refused', 'kept', 'kept'], 0]);
});

it('leaves nothing when the session is ended on another device in the middle of an answer', async () => {
  const on = await opened();
  on.agent.live(delta('Both'));
  on.server.me = null;
  on.server.cut(4401);
  await on.clock.pass(10 * SECOND);
  expect(await keptOn(on)).toBe('');
  expect(on.client.connection().me.name).toBe('');
});

it('goes back and forth between two workspaces twenty times, and hears each event once', async () => {
  const on = await opened();
  const { events } = listen(on.client);
  for (let n = 0; n < 20; n += 1) {
    await on.client.switchTo(n % 2 ? LANTERN : HOME);
    await on.clock.pass(SECOND);
  }
  const before = events.length;
  on.agent.live(delta('a'));
  on.server.agent(HOME).live(delta('b'));
  await settle();
  expect(events.slice(before)).toMatchObject([{ delta: 'a' }]);
  expect(on.server.openLines).toBe(1);
});

it('does a word once whenever the tab is killed after the press, or never had it', async () => {
  const outcomes: string[] = [];
  for (let turns = 0; turns <= 12; turns += 1) {
    const on = stage();
    const tab = mortal(on);
    const client = await openWith(tab.needs);
    await on.clock.pass(SECOND);
    watched(client.send(turn('one')));
    for (let step = 0; step < turns; step += 1) await Promise.resolve();
    tab.kill();
    await on.clock.pass(MINUTE);
    await on.open();
    await on.clock.pass(MINUTE);
    outcomes.push(textsOf(on.agent).join());
    expect(on.server.faults).toEqual([]);
  }
  expect(new Set(outcomes.slice(0, 3)).size).toBeLessThanOrEqual(2);
  expect(outcomes.slice(3)).toEqual(Array.from({ length: 10 }, () => 'one'));
});

it('leaves no refused word behind when two tabs had it', async () => {
  const on = await opened();
  await on.open();
  await on.fly();
  const sent = watched(on.client.send(turn('one')));
  await settle();
  on.agent.decide = () => ({ kind: 'failed', error: { code: 'BUDGET_CAP_REACHED' } });
  await on.land();
  expect(sent.state).toBe('refused');
  expect(await keptOn(on)).not.toContain('out/');
});

it('says yes once after the line broke under it, and never once two minutes have gone', async () => {
  const card = id<'approval'>('card-1');
  for (const [away, times] of [
    [60 * SECOND, 1],
    [5 * MINUTE, 0],
  ] as const) {
    const on = await opened();
    on.agent.decide = () => 'lost before';
    const said = watched(on.client.send(yes(card)));
    await settle();
    await on.fly();
    on.agent.decide = () => DONE;
    await on.clock.pass(away);
    expect(said.state).toBe(times === 1 ? 'open' : 'refused');
    await on.land();
    expect([yesesAt(on.agent.did), said.state]).toEqual([times, times === 1 ? 'kept' : 'refused']);
  }
});

it('uploads to the workspace it was pressed in, and gives the result to nobody after a switch', async () => {
  const on = await opened();
  const sent = watched(on.client.upload(new Blob(['abc']), 'plan.png'));
  await on.client.switchTo(HOME);
  await on.clock.pass(SECOND);
  expect(on.server.asked).toContain(`POST ${inWorkspace(LANTERN)}uploads`);
  expect(on.server.asked).not.toContain(`POST ${inWorkspace(HOME)}uploads`);
  expect(sent.value).toMatchObject({ kind: 'failed' });
});

it.each(['index.ts', 'web/index.ts'])('weighs at most 60 KB zipped without React: %s', async (door) => {
  const made = await build({
    root: PACKAGE,
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      lib: { entry: doorAt(door), formats: ['es'] },
      rollupOptions: { external: [/^react(\/|$)/] },
    },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  const weight = gzipSync(first.output[0].code).length;
  expect(weight, `${door} weighs ${weight} bytes`).toBeLessThan(60_000);
});
