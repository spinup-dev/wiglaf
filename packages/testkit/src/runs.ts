import type {
  HelperId,
  HelperRun,
  Quota,
  RunId,
  RunState,
  Runs,
  Swarm,
  TaskId,
  Watch,
  Watches,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { Rows } from './rows.ts';
import { sampleWatch, TASK, USER } from './samples.ts';

const TO = { pause: 'paused', continue: 'working', stop: 'stopped' } as const;
/** RUN-3: "Stop ends it". Nothing wakes a run that is over. */
const OVER: readonly RunState[] = ['done', 'failed', 'stopped'];

export const fakeRuns = (): Runs => {
  const runs = new Rows<HelperRun>();
  let made = 0;
  return {
    start: async ({ taskId, capUsd, helperId = 'helper-fake' as HelperId }) => {
      made += 1;
      const run: HelperRun = {
        id: `run-${made}` as RunId,
        helperId,
        taskId,
        state: 'queued',
        line: 'Starting',
        stepsDone: 0,
        stepsTotal: 1,
        viewKind: 'steps',
        spentUsd: 0,
        capUsd,
      };
      return ok(runs.put(run.id, run));
    },
    control: async (id, to) => {
      const run = runs.get(id);
      if (!run) return fail('NOT_FOUND', 'run not found');
      if (run.state === 'stopped' && to === 'stop') return okVoid();
      if (OVER.includes(run.state)) return fail('CONFLICT', `the run is ${run.state}`);
      runs.put(id, { ...run, state: TO[to] });
      return okVoid();
    },
    tell: async (id) => {
      const run = runs.get(id);
      if (!run) return fail('NOT_FOUND', 'run not found');
      return OVER.includes(run.state) ? fail('CONFLICT', `the run is ${run.state}`) : okVoid();
    },
    watch: () => {},
    frame: () => {},
  };
};

export const runsSuite: PortSuite<Runs> = async (make) => {
  const runs = await make();
  const job = { taskId: TASK, job: 'suite job', results: 'done', capUsd: 1 };
  const { id } = expectOk(await runs.start(job), 'Runs.start');
  expectOk(await runs.control(id, 'pause'), 'Runs.control pause');
  expectOk(await runs.control(id, 'continue'), 'Runs.control continue');
  expectOk(await runs.tell(id, 'keep going'), 'Runs.tell');
  runs.watch(id, true);
  runs.frame(id, { kind: 'steps', steps: [] });
  expectOk(await runs.control(id, 'stop'), 'Runs.control stop');
  assert(!(await runs.control(id, 'continue')).ok, 'Runs.control must not wake a run that was stopped');
  expectErr(await runs.control('missing' as RunId, 'stop'), 'NOT_FOUND', 'Runs.control of a run that is not there');
};

export const fakeWatches = (): Watches => {
  const watches = new Rows<Watch>();
  return {
    set: async (watch) => ok(watches.put(watch.id, watch)),
    remove: async (id) => (watches.remove(id) ? okVoid() : fail('NOT_FOUND', 'watch not found')),
    runNow: async (id) =>
      watches.get(id) ? ok({ taskId: `task-watch-${id}` as TaskId }) : fail('NOT_FOUND', 'watch not found'),
    pauseAll: async () => {},
  };
};

export const watchesSuite: PortSuite<Watches> = async (make) => {
  const watches = await make();
  const watch = sampleWatch();
  expectOk(await watches.set(watch), 'Watches.set');
  const ran = expectOk(await watches.runNow(watch.id), 'Watches.runNow');
  assert(ran.taskId.length > 0, 'Watches.runNow must return a task id');
  await watches.pauseAll(USER, true);
  expectOk(await watches.remove(watch.id), 'Watches.remove');
  expectErr(await watches.runNow(watch.id), 'NOT_FOUND', 'Watches.runNow after remove');
};

export const fakeSwarm = (): Swarm => ({
  run: async () => ok({ results: [], checkedBy: 'run-check' as RunId }),
});

export const swarmSuite: PortSuite<Swarm> = async (make) => {
  const swarm = await make();
  const ran = expectOk(await swarm.run({ taskId: TASK, ask: 'Compare venues', capUsd: 1, helpers: 2 }), 'Swarm.run');
  assert(ran.checkedBy.length > 0, 'Swarm.run must name the checker run');
};

export const fakeQuota = (): Quota => ({
  take: async () => ok({ waitMs: 0 }),
});

export const quotaSuite: PortSuite<Quota> = async (make) => {
  const quota = await make();
  const taken = expectOk(await quota.take('fake-provider', 1), 'Quota.take');
  assert(taken.waitMs >= 0, 'Quota.take must say how long to wait');
};
