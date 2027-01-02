import type {
  PlanLimits,
  Plans,
  Plugins,
  Portability,
  Retention,
  Scanner,
  ScreenChecker,
  ScreenMaker,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, fail, ok, okVoid } from './core.ts';
import { APPROVAL, REF, sampleMoment, sampleScreen, USER, WS } from './samples.ts';

export const fakeScreenChecker = (): ScreenChecker => ({
  check: () => ({ screen: null, faults: [] }),
});

export const screenCheckerSuite: PortSuite<ScreenChecker> = async (make) => {
  const checker = await make();
  const checked = checker.check(sampleScreen(), sampleMoment());
  assert(Array.isArray(checked.faults), 'ScreenChecker.check must return faults');
  assert(checked.screen === null || typeof checked.screen === 'object', 'ScreenChecker.check shape');
};

export const fakePlugins = (): Plugins => {
  const installed = new Map<string, string>();
  return {
    install: async (p) => {
      installed.set(p.id, p.version);
      return ok({ needsSignIn: false });
    },
    update: async (id, version) => {
      if (!installed.has(id)) return fail('NOT_FOUND', 'plugin not installed');
      installed.set(id, version);
      return ok({ asksForMore: [] });
    },
    remove: async (id) => {
      if (!installed.delete(id)) return fail('NOT_FOUND', 'plugin not installed');
      return okVoid();
    },
  };
};

export const pluginsSuite: PortSuite<Plugins> = async (make) => {
  const plugins = await make();
  const installed = expectOk(
    await plugins.install({ id: 'fake-plugin', version: '1.0.0', by: USER, approvalId: APPROVAL }),
    'Plugins.install',
  );
  assert(typeof installed.needsSignIn === 'boolean', 'Plugins.install must report sign-in need');
  const updated = expectOk(await plugins.update('fake-plugin', '1.1.0'), 'Plugins.update');
  assert(Array.isArray(updated.asksForMore), 'Plugins.update must list new permissions');
  expectOk(await plugins.remove('fake-plugin'), 'Plugins.remove');
};

export const fakeScanner = (): Scanner => ({
  scan: async () => ok({ verdict: 'passed' as const, found: [] }),
  takeBack: async () => ({ workspaces: 0 }),
});

export const scannerSuite: PortSuite<Scanner> = async (make) => {
  const scanner = await make();
  const scanned = expectOk(await scanner.scan(new Uint8Array([1, 2, 3])), 'Scanner.scan');
  assert(typeof scanned.verdict === 'string' && Array.isArray(scanned.found), 'Scanner.scan shape');
  const taken = await scanner.takeBack('item-1', 'reported');
  assert(typeof taken.workspaces === 'number', 'Scanner.takeBack shape');
};

export const fakeRetention = (): Retention => ({
  sweep: async () => ok({ removed: 0 }),
  deleteWorkspace: async () => ok({ jobId: 'job-workspace' }),
  deletePerson: async () => ok({ jobId: 'job-person' }),
});

export const retentionSuite: PortSuite<Retention> = async (make) => {
  const retention = await make();
  const swept = expectOk(await retention.sweep(WS), 'Retention.sweep');
  assert(typeof swept.removed === 'number', 'Retention.sweep must count removed rows');
  expectOk(await retention.deleteWorkspace(WS, USER), 'Retention.deleteWorkspace');
  expectOk(await retention.deletePerson(USER, {}), 'Retention.deletePerson');
};

const sampleLimits = (): PlanLimits => ({
  plan: 'free',
  usdAMonth: 0,
  aPerson: false,
  people: 1,
  privateMessages: 50,
  computerMs: 0,
  browserMs: 0,
  storageBytes: 1000,
  madeApps: 0,
  monthUsd: null,
  dayUsd: null,
  taskUsd: null,
  has: [],
});

export const fakePlans = (): Plans => ({
  limits: async () => sampleLimits(),
  changed: async () => {},
});

export const plansSuite: PortSuite<Plans> = async (make) => {
  const plans = await make();
  const limits = await plans.limits(WS);
  assert(typeof limits.plan === 'string', 'Plans.limits must return a plan');
  await plans.changed(WS);
};

export const fakePortability = (): Portability => ({
  exportAll: async () => ok({ jobId: 'job-export' }),
  bringIn: async () => ok({ jobId: 'job-import' }),
});

export const portabilitySuite: PortSuite<Portability> = async (make) => {
  const portability = await make();
  const exported = expectOk(await portability.exportAll(WS, 'everyone'), 'Portability.exportAll');
  assert(exported.jobId.length > 0, 'Portability.exportAll must return a job id');
  const brought = expectOk(await portability.bringIn(USER, REF, 'ours'), 'Portability.bringIn');
  assert(brought.jobId.length > 0, 'Portability.bringIn must return a job id');
};

export const fakeScreenMaker = (): ScreenMaker => ({
  make: async () => ok(null),
  change: async (screen) => ok(screen),
});

export const screenMakerSuite: PortSuite<ScreenMaker> = async (make) => {
  const maker = await make();
  const made = expectOk(await maker.make(sampleMoment(), () => {}), 'ScreenMaker.make');
  assert(made === null || typeof made === 'object', 'ScreenMaker.make must return a screen or null');
  const changed = expectOk(await maker.change(made ?? sampleScreen(), 'change it'), 'ScreenMaker.change');
  assert(changed.title.length > 0, 'ScreenMaker.change must return a screen');
};
