// What CLI-3 stands on: an act that leaves, costs or deletes is never done before the server says so, and a yes never goes out later than it was meant.
import { expect, it } from 'vitest';
import type { CommandAnswer } from '../../../packages/protocol/src/index.ts';
import { DONE } from './actor.ts';
import { opened, type Stage, settle, turn, watched, yes } from './kit.ts';
import { id, MINUTE, SECOND } from './people.ts';

const CARD = id<'approval'>('card-1');
const NEW_CARD = id<'approval'>('card-2');
const share = { ref: 'item://docs/doc/venues', with: 'anyone_with_the_link', may: 'see' } as const;
const WAITING: CommandAnswer = { kind: 'waiting', approvalId: CARD };
const yesesAt = (on: Stage): string[] =>
  on.agent.heard.flatMap((message) => (message.type === 'decide_approval' ? [message.approvalId] : []));

it('is done with a yes only when the server has answered', async () => {
  const on = await opened();
  on.agent.isHolding = true;
  const said = watched(on.client.send(yes(CARD)));
  await on.clock.pass(5 * SECOND - 1);
  expect(said.state).toBe('open');
  on.agent.release();
  await settle();
  expect(said.state).toBe('kept');
  expect(yesesAt(on)).toEqual([CARD]);
});

it('refuses a yes without a connection, and never sends it later', async () => {
  const on = await opened();
  await on.fly();
  const said = watched(on.client.send(yes(CARD)));
  await on.clock.pass(SECOND);
  expect(said).toMatchObject({ state: 'refused', error: { code: 'PROVIDER_DOWN' } });
  await on.land();
  expect(yesesAt(on)).toEqual([]);
  await on.client.close();
  await on.open();
  await on.clock.pass(MINUTE);
  expect(yesesAt(on)).toEqual([]);
});

it.each([
  ['was edited', { status: 'invalidated', replacedBy: NEW_CARD }],
  ['ran out', { status: 'expired' }],
] as const)('does not send a yes again for a card that %s while the line was gone', async (_, how) => {
  const on = await opened();
  on.agent.decide = () => 'lost before';
  const said = watched(on.client.send(yes(CARD)));
  await settle();
  const before = yesesAt(on).length;
  on.agent.decide = () => DONE;
  on.agent.tell({ type: 'approval_closed', approvalId: CARD, ...how });
  await on.clock.pass(2 * MINUTE);
  expect(yesesAt(on)).toHaveLength(before);
  expect(on.agent.did).toEqual([]);
  expect(said.state).toBe('refused');
});

it('gives back why a yes was refused, and which card took its place', async () => {
  const on = await opened();
  on.agent.decide = () => ({ kind: 'failed', error: { code: 'CONFLICT', replacedBy: NEW_CARD } });
  const said = watched(on.client.send(yes(CARD)));
  await on.clock.pass(SECOND);
  expect(said).toMatchObject({ state: 'refused', error: { code: 'CONFLICT', replacedBy: NEW_CARD } });
});

it('says yes once when the answer to it is lost', async () => {
  const on = await opened();
  on.agent.decide = (act) => (act.what === 'decide_approval' ? 'lost after' : DONE);
  const said = watched(on.client.send(yes(CARD)));
  await on.clock.pass(2 * MINUTE);
  expect(on.agent.did.map((act) => act.what)).toEqual(['decide_approval']);
  expect(said.state).toBe('kept');
  expect(on.server.faults).toEqual([]);
});

it('fails at once with an act that needs a yes when there is no connection, and never does it later', async () => {
  const on = await opened();
  await on.fly();
  const shared = watched(on.client.run('files.share', share));
  const behind = watched(on.client.send(turn('hello')));
  await on.clock.pass(SECOND);
  expect(shared).toMatchObject({ state: 'kept', value: { kind: 'failed', error: { code: 'PROVIDER_DOWN' } } });
  await on.land();
  expect(on.agent.did.map((act) => act.what)).toEqual(['send_turn']);
  expect(behind.state).toBe('kept');
});

it('gives the card of an act that needs a yes, and not a result', async () => {
  const on = await opened();
  on.agent.decide = () => WAITING;
  on.agent.isHolding = true;
  const shared = watched(on.client.run('files.share', share));
  await on.clock.pass(5 * SECOND - 1);
  expect(shared.state).toBe('open');
  on.agent.release();
  await settle();
  expect(shared).toMatchObject({ state: 'kept', value: WAITING });
});

it('makes one card when the answer to an act is lost', async () => {
  const on = await opened();
  let cards = 0;
  on.agent.decide = (act) => {
    if (act.what !== 'files.share') return DONE;
    cards += 1;
    return 'lost after';
  };
  const shared = watched(on.client.run('files.share', share));
  await on.clock.pass(2 * MINUTE);
  expect(cards).toBe(1);
  expect(shared.state).toBe('kept');
  expect(on.server.faults).toEqual([]);
});
