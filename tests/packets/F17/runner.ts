// Collects and executes suite cases via SuiteRegistrar, wraps fakes cleanly, and checks Vitest 1-arg registration.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HERE, type SuiteRegistrar } from './built.ts';
import { caseIdOf } from './catalog.ts';

type Hook = () => void | Promise<void>;
type Scope = {
  beforeAll: Hook[];
  afterAll: Hook[];
  beforeEach: Hook[];
  afterEach: Hook[];
};
type RegisteredCase = {
  id: string;
  name: string;
  fn: Hook;
  scopes: readonly Scope[];
};
export type CaseResult = {
  id: string;
  name: string;
  ok: boolean;
  error?: string;
};

const makeScope = (): Scope => ({ beforeAll: [], afterAll: [], beforeEach: [], afterEach: [] });

export const collect = (register: (registrar: SuiteRegistrar) => void): RegisteredCase[] => {
  const root = makeScope();
  const stack: Scope[] = [root];
  const cases: RegisteredCase[] = [];
  const top = (): Scope => stack[stack.length - 1] ?? root;

  const registrar: SuiteRegistrar = {
    describe(_name, fn) {
      const next = makeScope();
      stack.push(next);
      try {
        fn();
      } finally {
        stack.pop();
      }
    },
    it(name, fn) {
      cases.push({ id: caseIdOf(name), name, fn, scopes: [...stack] });
    },
    beforeAll(fn) {
      top().beforeAll.push(fn);
    },
    afterAll(fn) {
      top().afterAll.push(fn);
    },
    beforeEach(fn) {
      top().beforeEach.push(fn);
    },
    afterEach(fn) {
      top().afterEach.push(fn);
    },
  };
  register(registrar);
  return cases;
};

const uniqueScopes = (cases: readonly RegisteredCase[]): Scope[] => {
  const seen = new Set<Scope>();
  for (const item of cases) for (const scope of item.scopes) seen.add(scope);
  return [...seen];
};

const runOne = async (item: RegisteredCase): Promise<CaseResult> => {
  try {
    for (const scope of item.scopes) for (const hook of scope.beforeEach) await hook();
    await item.fn();
    return { id: item.id, name: item.name, ok: true };
  } catch (err) {
    return { id: item.id, name: item.name, ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    for (const scope of [...item.scopes].reverse()) {
      for (const hook of [...scope.afterEach].reverse()) await hook();
    }
  }
};

export const execute = async (
  register: (registrar: SuiteRegistrar) => void,
  only?: readonly string[],
): Promise<CaseResult[]> => {
  const all = collect(register);
  const picked = only ? all.filter((item) => only.includes(item.id)) : all;
  const scopes = uniqueScopes(picked);
  const results: CaseResult[] = [];
  for (const scope of scopes) for (const hook of scope.beforeAll) await hook();
  try {
    for (const item of picked) results.push(await runOne(item));
  } finally {
    for (const scope of [...scopes].reverse()) {
      for (const hook of [...scope.afterAll].reverse()) await hook();
    }
  }
  return results;
};

/** Wraps a fake object or class instance while preserving its prototype methods, `this` binding and symbols. */
export const wrap = <T extends object>(target: T, overrides: Partial<T>): T =>
  new Proxy(target, {
    get(obj, prop) {
      if (Object.hasOwn(overrides, prop)) return Reflect.get(overrides, prop, overrides);
      const value = Reflect.get(obj, prop, obj);
      return typeof value === 'function' ? value.bind(obj) : value;
    },
    has(obj, prop) {
      if (Object.hasOwn(overrides, prop)) return Reflect.get(overrides, prop, overrides) !== undefined;
      return Reflect.has(obj, prop);
    },
  });

type VitestReport = {
  testResults: { assertionResults: { title: string; status: string }[] }[];
};

/** Runs a temporary Vitest file that calls all 5 suites with their 1-argument signatures. */
export const runVitestSmoke = (doorPath: string): { titles: string[]; passed: string[] } => {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'f17-vitest-'));
  const configPath = join(dir, 'vitest.config.mjs');
  const testPath = join(dir, 'suites.test.ts');
  const reportPath = join(dir, 'report.json');
  try {
    writeFileSync(configPath, `export default { test: { include: [${JSON.stringify(testPath)}] } };\n`);
    writeFileSync(
      testPath,
      [
        `import { adapterSuite, blockSuite, browserSuite, connectorSuite, fakes, sandboxSuite } from ${JSON.stringify(doorPath)};`,
        'blockSuite(fakes.block());',
        'sandboxSuite(fakes.sandbox());',
        'browserSuite(fakes.browser());',
        'connectorSuite(fakes.connector());',
        'adapterSuite(fakes.adapter());',
      ].join('\n'),
    );
    execFileSync(
      join(HERE, 'node_modules/.bin/vitest'),
      [
        'run',
        '--root',
        HERE,
        '--config',
        configPath,
        '-t',
        '\\b(BLK-1|SB-01|BR-01|CN-01|AD-01)\\b',
        '--reporter=json',
        `--outputFile=${reportPath}`,
      ],
      { cwd: HERE, encoding: 'utf8' },
    );
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as VitestReport;
    const assertions = report.testResults.flatMap((file) => file.assertionResults);
    return {
      titles: assertions.map((a) => a.title),
      passed: assertions.filter((a) => a.status === 'passed').map((a) => a.title),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
