// ENG-1: a turn that needs a yes ends at once. With a card waiting, the next message is answered.
import { beforeEach, expect, it } from 'vitest';
import { type ApprovalId, argsHash } from '../../../packages/protocol/src/index.ts';
import { addCard, BADGES } from './file.ts';
import { lastWords, MAIL_EFFECT, MEERA, no, PAGE, resultsSince, type Script } from './outside.ts';
import { DAY, holdTime, settle } from './power.ts';
import { World } from './world.ts';

const SEND = 'Send the badge email to Kiran';
/** A model that always wants to send, as long as that is the last thing it was asked. */
const sendsMail: Script = (request) =>
  lastWords(request).includes(SEND)
    ? { text: 'Here it is.', calls: [{ name: 'mail.send', args: BADGES }] }
    : { text: 'It is ten past nine.' };

beforeEach(() => holdTime());

it('the turn ends with a card, and the next message is answered while the card waits', async () => {
  const world = new World();
  world.out.script = sendsMail;
  const life = await world.wake();

  const turn = await world.say(life, SEND);
  expect(await world.ended(turn)).toMatchObject({ state: 'completed', outcome: 'done' });
  expect(world.out.asks, 'the model is not asked again while the card waits').toHaveLength(1);

  const card = world.file.one('SELECT * FROM approvals');
  expect(card).toMatchObject({
    asked_by_kind: 'turn',
    turn_id: turn,
    status: 'pending',
    title: MAIL_EFFECT.title,
    yes_label: MAIL_EFFECT.yesLabel,
    destination: MAIL_EFFECT.destination,
    account_id: BADGES.connectionId,
    subject: BADGES.subject,
    body: BADGES.body,
    unusual: MAIL_EFFECT.unusual,
    tool: 'mail.send',
    tool_version: '1',
    args_hash: argsHash('mail.send', '1', BADGES),
  });
  expect(JSON.parse(String(card.args_json))).toEqual(BADGES);
  expect(JSON.parse(String(card.recipients_json))).toEqual(MAIL_EFFECT.recipients);
  expect(Number(card.expires_at)).toBeGreaterThan(Date.now());
  expect(Number(card.expires_at)).toBeLessThanOrEqual(Date.now() + 7 * DAY);
  expect(world.events('approval_required')).toMatchObject([{ approvalId: card.id, turnId: turn }]);

  expect(await world.hear(life, 'What time is it?')).toBe('It is ten past nine.');
  expect(world.file.one('SELECT status FROM approvals')).toEqual({ status: 'pending' });
  expect(world.out.outbox, 'nothing leaves without a yes').toEqual([]);
});

it('a restart does not ask the model again while the card waits, and the next message is answered', async () => {
  const world = new World();
  world.out.script = sendsMail;
  const turn = await world.say(await world.wake(), SEND);
  await world.ended(turn);

  const life = await world.wake();
  await settle();
  expect(world.out.asks).toHaveLength(1);
  expect(await world.hear(life, 'What time is it?')).toBe('It is ten past nine.');
  expect(world.file.rows('SELECT status FROM approvals')).toEqual([{ status: 'pending' }]);
  expect(world.out.outbox).toEqual([]);
});

it('the turn also ends when somebody behind the tool made the card', async () => {
  const world = new World();
  const approvalId = 'card-of-the-bus' as ApprovalId;
  world.out.give({
    name: 'docs.share',
    risk: 'change',
    run: () => {
      addCard(world.file, approvalId, { kind: 'block', id: 'docs' });
      return no('NEEDS_YES', { approvalId });
    },
  });
  world.out.script = (request) =>
    lastWords(request).includes('Share it') ? { calls: [{ name: 'docs.share', args: {} }] } : { text: 'Of course.' };
  const life = await world.wake();

  const turn = await world.say(life, 'Share it with Lina');
  expect(await world.ended(turn)).toMatchObject({ state: 'completed', outcome: 'done' });
  expect(world.out.asks).toHaveLength(1);
  expect(world.out.callsOf('docs.share')).toHaveLength(1);
  expect(await world.hear(life, 'Thanks')).toBe('Of course.');
  expect(world.file.rows('SELECT id, status FROM approvals')).toEqual([{ id: approvalId, status: 'pending' }]);
});

it('the gate hears what the person said, the exact act and its effect, and no word of the page that was read', async () => {
  const world = new World();
  world.out.script = (request) =>
    resultsSince(request, SEND)
      ? sendsMail(request)
      : { calls: [{ name: 'web.read', args: { url: 'https://halls.example' } }] };
  const life = await world.wake();
  await world.ended(await world.say(life, SEND));

  const input = world.out.gateInputs.find((asked) => asked.tool === 'mail.send');
  const { title: _, ...effect } = MAIL_EFFECT;
  expect(input).toMatchObject({
    toolVersion: '1',
    args: BADGES,
    argsHash: argsHash('mail.send', '1', BADGES),
    risk: 'consequential',
    effect,
    taint: 'private_no_train',
  });
  expect(input?.personsWords).toContain(SEND);
  expect(input?.personsWords).not.toContain(PAGE);
  expect(input?.personsWords, 'what the model said is not what the person said').not.toContain('Here it is');
  expect(world.file.one('SELECT person_id FROM turns')).toEqual({ person_id: MEERA });
});
