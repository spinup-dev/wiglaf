// SHP-5: a call to another block goes through the policy gate.
// Contract: a block calling another's `consequential` command gets NEEDS_YES with the approvalId, not a result.
import { describe, expect, it } from 'vitest';
import type { BlockCommand, BlockManifest, InputOf, OutputOf, Result } from '../../../packages/protocol/src/index.ts';
import { argsHash, schemas } from '../../../packages/protocol/src/index.ts';
import { loadCommandBus } from './built.ts';
import {
  makeAccess,
  makeApprovals,
  makeAudit,
  makeClock,
  makeFileStore,
  makeGate,
  makeIds,
  makePlatformStore,
  personCaller,
  taskId,
  userId,
  wsId,
} from './fakes.ts';
import { makeDocsBlock, makeMailBlock, makeProbes, makeTasksBlock, SAMPLE_MAIL } from './sample.ts';

const WS = wsId('ws-shp5');
const MEERA = userId('user-meera');

const makeBusHarness = async (gateDecide?: Parameters<typeof makeGate>[0]) => {
  const createCommandBus = await loadCommandBus();
  const probes = makeProbes();
  const gate = makeGate(gateDecide);
  const audit = makeAudit();
  const approvals = makeApprovals();
  const files = makeFileStore();
  const platform = makePlatformStore();
  const blocks = [makeTasksBlock(probes), makeMailBlock(probes), makeDocsBlock(probes)];
  const bus = createCommandBus({
    blocks,
    access: makeAccess(),
    gate,
    audit,
    clock: makeClock(),
    ids: makeIds('apv'),
    approvals,
    files: (ws) => files.contextFor(ws),
    work: (ws) => platform.workFor(ws),
    shared: (ws) => platform.sharedFor(ws),
  });
  return { bus, probes, gate, audit, approvals, files };
};

describe('SHP-5, cross-block calls go through the policy gate', () => {
  it('returns NEEDS_YES with approvalId instead of running a consequential command in another block', async () => {
    const { bus, probes, gate, approvals } = await makeBusHarness();
    const caller = personCaller(WS, MEERA);

    const answer = await bus.run(caller, 'tasks.dismiss', { taskId: taskId('task-1') }, 'key-shp5-1');

    expect(probes.mailSent).toBe(0);
    const cross = probes.lastCrossBlockResult as Result<unknown>;
    expect(cross).toBeDefined();
    expect(cross.ok).toBe(false);
    if (cross.ok) return;
    expect(cross.error.code).toBe('NEEDS_YES');
    expect(cross.error.approvalId).toBeTruthy();

    const gateCall = gate.inputs.find((input) => input.tool === 'mail.send');
    expect(gateCall).toBeDefined();
    expect(gateCall?.risk).toBe('consequential');
    expect(gateCall?.argsHash).toBe(argsHash('mail.send', '1', SAMPLE_MAIL));

    const approvalId = cross.error.approvalId;
    const saved = approvalId ? approvals.byId.get(approvalId) : undefined;
    expect(saved).toBeDefined();
    expect(saved?.tool).toBe('mail.send');
    expect(saved?.status).toBe('pending');
    expect(saved?.askedBy).toEqual({ kind: 'block', id: 'tasks' });

    expect(answer.kind === 'waiting' || (answer.kind === 'failed' && answer.error.code === 'NEEDS_YES')).toBe(true);
  });

  it('routes non-consequential cross-block calls through the policy gate and respects deny', async () => {
    const createCommandBus = await loadCommandBus();
    const probes = makeProbes();
    const gate = makeGate((input) =>
      input.tool === 'tasks.list' ? { kind: 'deny', reason: 'blocked by policy' } : { kind: 'allow' },
    );
    const callerBlock: BlockManifest = {
      id: 'caller-block',
      version: '1.0.0',
      name: 'Caller',
      icon: 'check',
      stores: 'nothing',
      pages: [],
      items: [],
      commands: [
        {
          id: 'brief.now',
          version: '1',
          title: () => 'Read tasks from another block',
          input: schemas.server.commands['brief.now'].input as unknown as BlockCommand<
            InputOf<'brief.now'>,
            OutputOf<'brief.now'>
          >['input'],
          output: schemas.server.commands['brief.now'].output as unknown as BlockCommand<
            InputOf<'brief.now'>,
            OutputOf<'brief.now'>
          >['output'],
          risk: 'change',
          usedBy: 'person',
          run: async (ctx) => {
            const res = await ctx.call('tasks.list', {});
            probes.lastCrossBlockResult = res;
            if (!res.ok) return res;
            return { ok: true, value: { day: '2027-01-05', title: 'Brief', line: 'ok', items: [], madeAt: ctx.now() } };
          },
          undo: async () => ({ ok: true, value: undefined }),
        },
      ],
      events: [],
    };
    const platform = makePlatformStore();
    const bus = createCommandBus({
      blocks: [makeTasksBlock(probes), callerBlock],
      access: makeAccess(),
      gate,
      audit: makeAudit(),
      clock: makeClock(),
      ids: makeIds('id'),
      approvals: makeApprovals(),
      work: (ws) => platform.workFor(ws),
      shared: (ws) => platform.sharedFor(ws),
    });

    const answer = await bus.run(personCaller(WS, MEERA), 'brief.now', {}, 'key-shp5-deny');
    expect(gate.inputs.some((input) => input.tool === 'tasks.list')).toBe(true);
    expect(answer.kind).toBe('failed');
    const cross = probes.lastCrossBlockResult as Result<unknown>;
    expect(cross.ok).toBe(false);
    if (!cross.ok) expect(['NOT_ALLOWED', 'NOT_ALLOWED_HERE']).toContain(cross.error.code);
  });

  it('withholds platform stores (work, shared, doors) from non-platform blocks', async () => {
    const { bus, probes, files } = await makeBusHarness();
    const saved = await files.contextFor(WS).save(null, new TextEncoder().encode('hello'), { kind: 'doc' });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const answer = await bus.run(personCaller(WS, MEERA), 'docs.get', { ref: saved.value.ref }, 'key-shp5-doc');
    expect(answer.kind).toBe('done');
    expect(probes.nonPlatformSawStores).toBe(false);
  });
});
