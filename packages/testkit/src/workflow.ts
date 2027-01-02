import type { ApprovalId, WorkflowEngine, WorkflowId, WorkflowRun, WorkflowRunId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { Rows } from './rows.ts';
import { APPROVAL, APPROVAL_B } from './samples.ts';

/** It runs no steps. What it keeps is which runs are over, and which cards were answered. */
export const fakeWorkflowEngine = (options: Timed = {}): WorkflowEngine => {
  const now = nowOf(options);
  const runs = new Rows<WorkflowRun>();
  const answered = new Set<ApprovalId>();
  let made = 0;
  return {
    start: async (workflowId, { trial, by }) => {
      made += 1;
      const id = `wfrun-${made}` as WorkflowRunId;
      const about = { id, workflowId, version: 1, trial, startedBy: by };
      return ok(runs.put(id, { ...about, state: 'working', spentUsd: 0, startedAt: now() }));
    },
    resume: async (runId, approval) => {
      const run = runs.get(runId);
      if (!run) return fail('NOT_FOUND', 'workflow run not found');
      if (answered.has(approval)) return fail('APPROVAL_ALREADY_DECIDED', 'the card was answered');
      if (run.state === 'stopped') return fail('CONFLICT', 'the run was stopped');
      answered.add(approval);
      return okVoid();
    },
    stop: async (runId) => {
      const run = runs.get(runId);
      if (!run) return fail('NOT_FOUND', 'workflow run not found');
      if (run.state !== 'stopped') runs.put(runId, { ...run, state: 'stopped', endedAt: now() });
      return okVoid();
    },
  };
};

export const workflowEngineSuite: PortSuite<WorkflowEngine> = async (make) => {
  const engine = await make();
  const start = { trial: false, by: 'press' } as const;
  const { id } = expectOk(await engine.start('wf-suite' as WorkflowId, start), 'WorkflowEngine.start');
  expectOk(await engine.resume(id, APPROVAL, 'approved'), 'WorkflowEngine.resume');
  assert(!(await engine.resume(id, APPROVAL, 'approved')).ok, 'WorkflowEngine.resume must take one yes once');
  expectErr(await engine.stop('missing' as WorkflowRunId), 'NOT_FOUND', 'WorkflowEngine.stop missing');
  expectOk(await engine.stop(id), 'WorkflowEngine.stop');
  assert(!(await engine.resume(id, APPROVAL_B, 'approved')).ok, 'WorkflowEngine.resume must not wake a stopped run');
};
