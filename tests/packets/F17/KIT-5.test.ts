// KIT-5: the shared suites are complete and can fail.
// Each case in contracts/suites.md (and BLK-1..BLK-8 in SPEC.md) has one test, the fake passes all,
// capability-limited drivers run every case without skipping, and 30 broken fakes are each caught
// by the case that names their fault.
import { describe, expect, it } from 'vitest';
import { BROKEN_APP_FAKES } from './broken-apps.ts';
import {
  BROKEN_COMPUTE_FAKES,
  type BrokenFake,
  runBrokenNoClickBrowser,
  runBrokenNoCopiesSandbox,
} from './broken-compute.ts';
import { loadSuites, type SuiteName, type SuiteRegistrar, type SuitesModule, suitesDoor } from './built.ts';
import { allCases, caseIdOf, casesOf, EXPECTED_COUNTS, SUITE_NAMES } from './catalog.ts';
import { collect, execute, runVitestSmoke } from './runner.ts';

const BROKEN_FAKES: readonly BrokenFake[] = [...BROKEN_COMPUTE_FAKES, ...BROKEN_APP_FAKES];

const registerFake = (mod: SuitesModule, suite: SuiteName): ((registrar: SuiteRegistrar) => void) => {
  switch (suite) {
    case 'block': {
      const target = mod.fakes.block();
      return (registrar) => mod.blockSuite(target, { registrar });
    }
    case 'sandbox': {
      const target = mod.fakes.sandbox();
      return (registrar) => mod.sandboxSuite(target, { registrar });
    }
    case 'browser': {
      const target = mod.fakes.browser();
      return (registrar) => mod.browserSuite(target, { registrar });
    }
    case 'connector': {
      const target = mod.fakes.connector();
      return (registrar) => mod.connectorSuite(target, { registrar });
    }
    case 'adapter': {
      const target = mod.fakes.adapter();
      return (registrar) => mod.adapterSuite(target, { registrar });
    }
  }
};

describe('KIT-5', () => {
  describe('completeness', () => {
    it.each(SUITE_NAMES)('registers every case of %s once, named by its id', async (suite) => {
      const mod = await loadSuites();
      const expected = casesOf(suite);
      expect(expected).toHaveLength(EXPECTED_COUNTS[suite]);
      const registered = collect(registerFake(mod, suite));
      const ids = registered.map((item) => item.id);
      expect(ids).toEqual(expected);
      expect(new Set(ids).size).toBe(expected.length);
    });

    it('registers all 122 cases in Vitest when called with one argument', () => {
      const expected = allCases();
      expect(expected).toHaveLength(122);
      const { titles, passed } = runVitestSmoke(suitesDoor());
      const ids = titles.map(caseIdOf);
      expect(ids).toEqual(expected);
      expect(passed.map(caseIdOf)).toEqual(['BLK-1', 'SB-01', 'BR-01', 'CN-01', 'AD-01']);
    });
  });

  describe('working fakes pass every case', () => {
    it.each(SUITE_NAMES)('the %s fake passes all cases', async (suite) => {
      const mod = await loadSuites();
      const results = await execute(registerFake(mod, suite));
      const failed = results.filter((r) => !r.ok).map((r) => `${r.id}: ${r.error ?? 'failed'}`);
      expect(failed).toEqual([]);
      expect(results.map((r) => r.id)).toEqual(casesOf(suite));
    });
  });

  describe('capability gating never skips cases', () => {
    it('runs all 30 browser cases and passes when click, signIn and watch are false', async () => {
      const mod = await loadSuites();
      const driver = mod.fakes.browser({ can: { click: false, signIn: false, watch: false } });
      const results = await execute((registrar) => mod.browserSuite(driver, { registrar }));
      expect(results.map((r) => r.id)).toEqual(casesOf('browser'));
      expect(results.filter((r) => !r.ok)).toEqual([]);
    });

    it('runs all 36 sandbox cases and passes when network, copies and screen are false', async () => {
      const mod = await loadSuites();
      const can = { network: false, copies: false, screen: false };
      const driver = mod.fakes.sandbox({ can });
      const results = await execute((registrar) => mod.sandboxSuite(driver, { registrar, can }));
      expect(results.map((r) => r.id)).toEqual(casesOf('sandbox'));
      expect(results.filter((r) => !r.ok)).toEqual([]);
    });

    it('catches a browser with can.click false that fails to answer NOT_ALLOWED_HERE', async () => {
      const mod = await loadSuites();
      const results = await runBrokenNoClickBrowser(mod);
      expect(results).toHaveLength(1);
      expect(results[0]?.id).toBe('BR-13');
      expect(results[0]?.ok).toBe(false);
    });

    it('catches a sandbox without copies that fails to answer NOT_ALLOWED_HERE', async () => {
      const mod = await loadSuites();
      const results = await runBrokenNoCopiesSandbox(mod);
      expect(results).toHaveLength(1);
      expect(results[0]?.id).toBe('SB-30');
      expect(results[0]?.ok).toBe(false);
    });
  });

  describe('30 broken fakes are caught by the case that names their fault', () => {
    it('covers 30 distinct faults spanning all five suites', async () => {
      await loadSuites();
      expect(BROKEN_FAKES).toHaveLength(30);
      expect(new Set(BROKEN_FAKES.map((b) => b.caseId)).size).toBe(30);
      expect(new Set(BROKEN_FAKES.map((b) => b.suite))).toEqual(new Set(SUITE_NAMES));
    });

    it.each(BROKEN_FAKES)('catches $caseId: $fault', async (broken) => {
      const mod = await loadSuites();
      const results = await broken.run(mod);
      expect(results).toHaveLength(1);
      expect(results[0]?.id).toBe(broken.caseId);
      expect(results[0]?.ok).toBe(false);
      expect(results[0]?.error?.length).toBeGreaterThan(0);
    });
  });
});
