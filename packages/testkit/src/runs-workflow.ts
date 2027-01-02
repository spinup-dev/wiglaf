import type {
  HelperId,
  HelperRun,
  Quota,
  RunId,
  Runs,
  Swarm,
  TaskId,
  UserId,
  Watch,
  Watches,
  WorkflowEngine,
  WorkflowId,
  WorkflowRun,
  WorkflowRunId,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectErr, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { APPROVAL, sampleWatch, TASK, USER } from './samples.ts';

export const fakeRuns = (): Runs => {
  let seq = 0;
  const runs = new Map<string, HelperRun>();
  return {
    start: async (p) => {
      seq += 1;
      const run: HelperRun = {
        id: `run-${seq}` as RunId,
        helperId: p.helperId ?? ('helper-fake' as HelperId),
        taskId: p.taskId,
        state: 'queued',
        line: 'Starting',
        stepsDone: 0,
        stepsTotal: 1,
        viewKind: 'steps',
        spentUsd: 0,
        capUsd: p.capUsd,
      };
      runs.set(run.id, run);
      return ok(run);
    },
    control: async (id, to) => {
      const run = runs.get(id);
      if (!run) return fail('NOT_FOUND', 'run not found');
      const state: HelperRun['state'] = to === 'pause' ? 'paused' : to === 'continue' ? 'working' : 'stopped';
      runs.set(id, { ...run, state });
      return okVoid();
    },
    tell: async (id) => {
      if (!runs.has(id)) return fail('NOT_FOUND', 'run not found');
      return okVoid();
    },
    watch: () => {},
    frame: () => {},
  };
};

export const runsSuite: PortSuite<Runs> = async (make) => {
  const runs = await make();
  const started = expectOk(
    await runs.start({ taskId: TASK, job: 'suite job', results: 'done', capUsd: 1 }),
    'Runs.start',
  );
  expectOk(await runs.control(started.id, 'pause'), 'Runs.control');
  expectOk(await runs.tell(started.id, 'keep going'), 'Runs.tell');
  expectOk(await runs.control(started.id, 'stop'), 'Runs.control stop');
  runs.watch(started.id, true);
  runs.frame(started.id, { kind: 'steps', steps: [] });
};

export const fakeWatches = (): Watches => {
  const watches = new Map<string, Watch>();
  return {
    set: async (watch) => {
      watches.set(watch.id, watch);
      return ok(watch);
    },
    remove: async (id) => {
      if (!watches.delete(id)) return fail('NOT_FOUND', 'watch not found');
      return okVoid();
    },
    runNow: async (id) => {
      if (!watches.has(id)) return fail('NOT_FOUND', 'watch not found');
      return ok({ taskId: `task-watch-${id}` as TaskId });
    },
    pauseAll: async (_user: UserId, _paused: boolean) => {},
  };
};

export const watchesSuite: PortSuite<Watches> = async (make) => {
  const watches = await make();
  const watch = sampleWatch();
  expectOk(await watches.set(watch), 'Watches.set');
  const ran = expectOk(await watches.runNow(watch.id), 'Watches.runNow');
  assert(ran.taskId.length > 0, 'Watches.runNow must return a task id');
  expectOk(await watches.remove(watch.id), 'Watches.remove');
  await watches.pauseAll(USER, true);
};

export const fakeSwarm = (): Swarm => ({
  run: async () => ok({ results: [], checkedBy: 'run-check' as RunId }),
});

export const swarmSuite: PortSuite<Swarm> = async (make) => {
  const swarm = await make();
  const ran = expectOk(await swarm.run({ taskId: TASK, ask: 'Compare venues', capUsd: 1, helpers: 2 }), 'Swarm.run');
  assert(ran.checkedBy.length > 0, 'Swarm.run must name the checker run');
};

export const fakeWorkflowEngine = (): WorkflowEngine => {
  let seq = 0;
  const runs = new Map<string, WorkflowRun>();
  return {
    start: async (id, o) => {
      seq += 1;
      const run: WorkflowRun = {
        id: `wfrun-${seq}` as WorkflowRunId,
        workflowId: id,
        version: 1,
        state: 'working',
        trial: o.trial,
        startedBy: o.by,
        spentUsd: 0,
        startedAt: NOW,
      };
      runs.set(run.id, run);
      return ok(run);
    },
    resume: async (runId, _approval, _outcome) => {
      if (!runs.has(runId)) return fail('NOT_FOUND', 'workflow run not found');
      return okVoid();
    },
    stop: async (runId) => {
      const run = runs.get(runId);
      if (!run) return fail('NOT_FOUND', 'workflow run not found');
      runs.set(runId, { ...run, state: 'stopped', endedAt: NOW });
      return okVoid();
    },
  };
};

export const workflowEngineSuite: PortSuite<WorkflowEngine> = async (make) => {
  const engine = await make();
  const run = expectOk(
    await engine.start('wf-suite' as WorkflowId, { trial: false, by: 'press' }),
    'WorkflowEngine.start',
  );
  expectOk(await engine.resume(run.id, APPROVAL, 'approved'), 'WorkflowEngine.resume');
  expectErr(await engine.stop('missing' as WorkflowRunId), 'NOT_FOUND', 'WorkflowEngine.stop missing');
  expectOk(await engine.stop(run.id), 'WorkflowEngine.stop');
};

export const fakeQuota = (): Quota => ({
  take: async (_provider, _n) => ok({ waitMs: 0 }),
});

export const quotaSuite: PortSuite<Quota> = async (make) => {
  const quota = await make();
  const taken = expectOk(await quota.take('fake-provider', 1), 'Quota.take');
  if (typeof taken.waitMs !== 'number') throw new Error('Quota.take must return waitMs');
};
