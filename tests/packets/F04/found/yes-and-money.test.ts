// A yes, the money and the same key twice, through the fakes.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { TaskId, WorkflowId } from '../../../../contracts/protocol/ids.ts';
import type { ChannelAdapter, OutboundMessage, Payments, SpendFor } from '../../../../contracts/protocol/ports.ts';
import type {
  ActorDoor,
  CommandBus,
  PlanLimits,
  Runs,
  Sites,
  WorkflowEngine,
  WorkStore,
} from '../../../../contracts/protocol/services.ts';
import { HERE } from '../ports.ts';
import { AGENT, caller, doors, fake, LANTERN, MEERA, SITE, YES } from './kit.ts';

const mail = { to: ['kiran@example.invalid'], subject: 'The offer', body: 'Here it is' };

// API-7 and CommandBus in services.ts: it asks the gate. 'mail.send' is consequential in commands-tools.ts, so the answer is a card that waits.
it('does not run a command that needs a yes', async () => {
  const ran = await fake<CommandBus>('CommandBus').run(caller(), 'mail.send', mail, 'key-1');
  expect(ran.kind).not.toBe('done');
});

it("does not run a command that needs a yes through an agent's door", async () => {
  const ran = await fake<ActorDoor>('ActorDoor').run(['agent', LANTERN, AGENT], caller(), 'mail.send', mail, 'key-1');
  expect(ran.kind).not.toBe('done');
});

// API-7: an unknown one gives 404. A misspelled id passes every test that uses the fake.
it('does not run a command that nobody has', async () => {
  const ran = await fake<CommandBus>('CommandBus').run(caller(), 'tasks.lisst', {}, 'key-1');
  expect(ran).toMatchObject({ kind: 'failed', error: { code: 'NOT_FOUND' } });
});

// API-1 and KEY_REUSED in errors.ts: "the same idempotency key with another body".
it('refuses the same key with another input', async () => {
  const bus = fake<CommandBus>('CommandBus');
  expect((await bus.run(caller(), 'tasks.list', { show: 'now' }, 'key-1')).kind).toBe('done');
  const other = await bus.run(caller(), 'tasks.list', { show: 'done' }, 'key-1');
  expect(other).toMatchObject({ kind: 'failed', error: { code: 'KEY_REUSED' } });
});

// ENG-2 and APPROVAL_ALREADY_DECIDED in errors.ts: two devices, one yes.
it('takes one yes for a workflow once', async () => {
  const engine = fake<WorkflowEngine>('WorkflowEngine');
  const run = await engine.start('workflow-1' as WorkflowId, { trial: false, by: 'press' });
  if (!run.ok) throw new Error('The workflow must start');
  const answers = await Promise.all([1, 2].map(() => engine.resume(run.value.id, YES, 'approved')));
  expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
});

// workflow.ts: a run that was stopped is over. A late yes must not wake it.
it('does not go on with a workflow that was stopped', async () => {
  const engine = fake<WorkflowEngine>('WorkflowEngine');
  const run = await engine.start('workflow-1' as WorkflowId, { trial: false, by: 'press' });
  if (!run.ok) throw new Error('The workflow must start');
  await engine.stop(run.value.id);
  expect((await engine.resume(run.value.id, YES, 'approved')).ok).toBe(false);
});

// RUN-3: "Stop ends it".
it('does not go on with a helper that was stopped', async () => {
  const runs = fake<Runs>('Runs');
  const run = await runs.start({ taskId: 'task-1' as TaskId, job: 'Compare', results: 'A list', capUsd: 1 });
  if (!run.ok) throw new Error('The run must start');
  await runs.control(run.value.id, 'stop');
  expect((await runs.control(run.value.id, 'continue')).ok).toBe(false);
});

// NOT_FOUND in errors.ts. The store holds no card at all, and says ok to a yes for one.
it('does not take a yes for a card that is not there', async () => {
  const store = fake<WorkStore>('WorkStore');
  const decided = await store.send({
    type: 'decide_approval',
    approvalId: YES,
    decision: 'approve',
    argsHash: '0'.repeat(64),
    idempotencyKey: 'key-1',
  });
  expect(decided).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

// INV-5 and ENG-2: a yes is for one act, once.
it('does not publish a second version on the yes for the first', async () => {
  const sites = fake<Sites>('Sites');
  const act = { id: SITE, slug: 'lantern', for: 'public', approvalId: YES } as const;
  expect((await sites.publish({ ...act, version: 1 })).ok).toBe(true);
  expect((await sites.publish({ ...act, version: 2 })).ok).toBe(false);
});

// SLUG_TAKEN in errors.ts.
it('does not give one web name to two sites', async () => {
  const sites = fake<Sites>('Sites');
  const act = { version: 1, slug: 'lantern', for: 'public' } as const;
  await sites.publish({ ...act, id: SITE, approvalId: YES });
  const second = await sites.publish({
    ...act,
    id: 'art-other' as typeof SITE,
    approvalId: 'approval-2' as typeof YES,
  });
  expect(second).toMatchObject({ ok: false, error: { code: 'SLUG_TAKEN' } });
});

// Budget.takeUnits in ports.ts: "The plan's limit and the workspace's own stop both count", "`left` is null when the plan has no limit".
it('stops at the limits of the plan that the same bag of doors names', async () => {
  const { plans, budget } = doors();
  const { madeApps, privateMessages } = await plans.limits(LANTERN);
  const apps = await budget.takeUnits('made_apps', (madeApps ?? 0) + 1);
  const messages = await budget.takeUnits('private_messages', (privateMessages ?? 0) + 1);
  expect(apps).toMatchObject(madeApps === null ? { ok: true } : { ok: false, error: { code: 'LIMIT_APPS' } });
  expect(messages).toMatchObject(
    privateMessages === null ? { ok: true } : { ok: false, error: { code: 'LIMIT_MESSAGES' } },
  );
});

// PlanLimits in services.ts: "One row of `plans` in packages/billing/plans.json". The fake's free plan has no limit in money, and the real one stops at $1.50.
it('has the limits of plans.json for the plan it names', async () => {
  const file = JSON.parse(readFileSync(join(HERE, 'packages/billing/plans.json'), 'utf8')) as { plans: PlanLimits[] };
  const limits = await doors().plans.limits(LANTERN);
  expect(limits).toEqual(file.plans.find((row) => row.plan === limits.plan));
});

// BUD-5 and Budget.hold in ports.ts: the first one that's full says so. Ten thousand dollars are held without a word.
it('does not hold more money than the month of its own plan has', async () => {
  const { plans, budget } = doors();
  const { monthUsd } = await plans.limits(LANTERN);
  const what: SpendFor = { personId: MEERA, agentId: AGENT, kind: 'llm', dedupeKey: 'use-1' };
  const held = await budget.hold(what, 10_000);
  expect({ monthUsd, ok: held.ok }).toEqual({ monthUsd: expect.any(Number), ok: false });
});

// Section 5.2, /hooks/:app: the signature proves the sender and the body names the workspace, 200 or 401.
it.each(['', 'not json', '{}'])('does not read a paid plan out of the payment message %j', async (body) => {
  const request = new Request('https://app.example.invalid/hooks/stripe', { method: 'POST', body });
  expect((await fake<Payments>('Payments').parse(request)).ok).toBe(false);
});

const card = (over: Partial<Extract<OutboundMessage, { kind: 'approval' }>> = {}): OutboundMessage => ({
  kind: 'approval',
  threadId: 'thread-1',
  title: 'Send this email to 2 people?',
  lines: [{ label: 'From', value: 'meera@lantern.example' }],
  recipients: [
    { address: 'kiran@example.invalid', as: 'to' },
    { address: 'dev@example.invalid', as: 'bcc' },
  ],
  body: 'The hall is free on Friday.',
  yesLabel: 'Send to 2 people',
  noLabel: "Don't send",
  approvalId: YES,
  argsHash: '0'.repeat(64),
  cardUrl: 'https://app.example.invalid/a/1',
  ...over,
});

// AD-23, and render() in ports.ts: "false: too long, or with a file or money in it".
it.each([
  ['too long', card({ body: 'a'.repeat(100_000) })],
  ['with money in it', card({ lines: [{ label: 'Amount', value: '₹4,20,000' }] })],
])('gives no shorter card for one that is %s', (_, message) => {
  expect(fake<ChannelAdapter>('ChannelAdapter').render(message).fits).toBe(false);
});

// AD-22: a card that fits shows the whole act. The fake keeps only the word "approval" and the thread.
it('shows every recipient, the whole content and both buttons on a card that fits', () => {
  const drawn = JSON.stringify(fake<ChannelAdapter>('ChannelAdapter').render(card()));
  const whole = ['kiran@example.invalid', 'dev@example.invalid', 'The hall is free', 'Send to 2 people', "Don't send"];
  expect(whole.filter((part) => !drawn.includes(part))).toEqual([]);
});
