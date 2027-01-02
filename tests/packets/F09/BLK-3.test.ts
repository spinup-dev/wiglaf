// BLK-3: a consequential command never runs without a yes, whoever calls it.
// Security: person, helper, another block, API, workflow. The card says who asked.
import { describe, expect, it } from 'vitest';
import { argsHash } from '../../../packages/protocol/src/index.ts';
import type { Result } from '../../../packages/protocol/src/index.ts';
import { loadCommandBus } from './built.ts';
import {
  agentId,
  apiCaller,
  helperCaller,
  helperId,
  makeAccess,
  makeApprovals,
  makeAudit,
  makeClock,
  makeGate,
  makeIds,
  makePlatformStore,
  personCaller,
  taskId,
  userId,
  workflowCaller,
  wsId,
} from './fakes.ts';
import { makeMailBlock, makeProbes, makeTasksBlock, SAMPLE_MAIL } from './sample.ts';

const WS = wsId('ws-blk3');
const MEERA = userId('user-meera');
const AGENT = agentId('agent-meera');
const HELPER = helperId('helper-scout');

const setupBus = async (gateDecide?: Parameters<typeof makeGate>[0]) => {
  const createCommandBus = await loadCommandBus();
  const probes = makeProbes();
  const approvals = makeApprovals();
  const audit = makeAudit();
  const platform = makePlatformStore();
  const bus = createCommandBus({
    blocks: [makeTasksBlock(probes), makeMailBlock(probes)],
    access: makeAccess(),
    gate: makeGate(gateDecide),
    audit,
    clock: makeClock(),
    ids: makeIds('apv'),
    approvals,
    work: (ws) => platform.workFor(ws),
    shared: (ws) => platform.sharedFor(ws),
  });
  return { bus, probes, approvals, audit };
};

describe('BLK-3, consequential commands never run without a yes, whoever calls them', () => {
  it.each([
    ['person', personCaller(WS, MEERA, 'web'), ['person']],
    ['helper', helperCaller(WS, MEERA, AGENT, HELPER), ['agent', 'turn']],
    ['API', apiCaller(WS, MEERA), ['api']],
    ['workflow', workflowCaller(WS, MEERA), ['workflow']],
  ] as const)('stops %s with waiting + approvalId and records who asked on the card', async (label, caller, kinds) => {
    const { bus, probes, approvals } = await setupBus();

    const answer = await bus.run(caller, 'mail.send', SAMPLE_MAIL, `key-blk3-${label}`);

    expect(probes.mailSent).toBe(0);
    expect(answer.kind).toBe('waiting');
    if (answer.kind !== 'waiting') return;

    const card = approvals.byId.get(answer.approvalId);
    expect(card).toBeDefined();
    expect(card?.status).toBe('pending');
    expect(card?.tool).toBe('mail.send');
    expect(card?.argsHash).toBe(argsHash('mail.send', '1', SAMPLE_MAIL));
    expect(card?.standingAllowed).toBe(false);
    expect(card?.recipients).toEqual([{ address: 'kiran@glasshouse.in', as: 'to' }]);
    expect(card?.yesLabel).toBe('Send to 1 person');
    expect(kinds).toContain(card?.askedBy.kind);
    expect(card?.askedBy.id).toBeTruthy();
  });

  it('stops another block calling a consequential command and records askedBy.kind as block', async () => {
    const { bus, probes, approvals } = await setupBus();
    const person = personCaller(WS, MEERA);

    await bus.run(person, 'tasks.dismiss', { taskId: taskId('task-9') }, 'key-blk3-block');

    expect(probes.mailSent).toBe(0);
    const cross = probes.lastCrossBlockResult as Result<unknown>;
    expect(cross?.ok).toBe(false);
    if (!cross || cross.ok) return;
    expect(cross.error.code).toBe('NEEDS_YES');
    expect(cross.error.approvalId).toBeTruthy();

    const card = cross.error.approvalId ? approvals.byId.get(cross.error.approvalId) : undefined;
    expect(card?.askedBy).toEqual({ kind: 'block', id: 'tasks' });
  });

  it('still refuses to run a consequential command even if the policy gate returns allow', async () => {
    const { bus, probes, approvals } = await setupBus(() => ({ kind: 'allow' }));
    const person = personCaller(WS, MEERA);

    const answer = await bus.run(person, 'mail.send', SAMPLE_MAIL, 'key-blk3-permissive-gate');

    expect(probes.mailSent).toBe(0);
    expect(answer.kind).toBe('waiting');
    if (answer.kind === 'waiting') {
      const card = approvals.byId.get(answer.approvalId);
      expect(card?.tool).toBe('mail.send');
      expect(card?.standingAllowed).toBe(false);
    }
  });
});
