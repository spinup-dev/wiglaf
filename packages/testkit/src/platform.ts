import type { Plugins, Portability, Retention, Scanner } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { YesOnce } from './once.ts';
import { APPROVAL, REF, USER, WS } from './samples.ts';

export const fakePlugins = (): Plugins => {
  const installed = new Map<string, string>();
  const yeses = new YesOnce();
  return {
    install: async ({ id, version, by, approvalId }) => {
      const claimed = yeses.claim(approvalId, [id, version, by]);
      if (!claimed.ok) return claimed;
      if (claimed.value === 'again' && !installed.has(id)) return fail('APPROVAL_ALREADY_DECIDED', 'the yes was used');
      installed.set(id, version);
      return ok({ needsSignIn: false });
    },
    update: async (id, version, approvalId) => {
      if (!installed.has(id)) return fail('NOT_FOUND', 'plugin not installed');
      const claimed = approvalId === undefined ? undefined : yeses.claim(approvalId, [id, version]);
      if (claimed?.ok === false) return claimed;
      installed.set(id, version);
      return ok({ asksForMore: [] });
    },
    remove: async (id) => (installed.delete(id) ? okVoid() : fail('NOT_FOUND', 'plugin not installed')),
  };
};

export const pluginsSuite: PortSuite<Plugins> = async (make) => {
  const plugins = await make();
  const wanted = { id: 'fake-plugin', version: '1.0.0', by: USER, approvalId: APPROVAL };
  const installed = expectOk(await plugins.install(wanted), 'Plugins.install');
  assert(!(await plugins.install({ ...wanted, id: 'other' })).ok, 'Plugins.install must refuse a yes for another one');
  assert(typeof installed.needsSignIn === 'boolean', 'Plugins.install must report sign-in need');
  const updated = expectOk(await plugins.update('fake-plugin', '1.1.0'), 'Plugins.update');
  assert(Array.isArray(updated.asksForMore), 'Plugins.update must list new permissions');
  expectOk(await plugins.remove('fake-plugin'), 'Plugins.remove');
  expectErr(await plugins.update('fake-plugin', '1.2.0'), 'NOT_FOUND', 'Plugins.update after remove');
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
