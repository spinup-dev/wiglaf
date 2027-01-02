// What the tests of F17 ask for, and where they find it.
//
// packages/testkit/suites/index.ts exports the five shared suites from contracts/suites.md,
// plus `fakes` for running each suite on a working fake:
//
//   blockSuite(manifest, options?)       8 cases: BLK-1 to BLK-8 (SPEC.md section 10)
//   sandboxSuite(driver, options?)      36 cases: SB-01 to SB-36 (contracts/suites.md)
//   browserSuite(driver, options?)      30 cases: BR-01 to BR-30 (contracts/suites.md)
//   connectorSuite(connector, options?) 20 cases: CN-01 to CN-20 (contracts/suites.md)
//   adapterSuite(adapter, options?)     28 cases: AD-01 to AD-28 (contracts/suites.md)
//
// Calling any suite with its single argument registers one Vitest test per case (never skipping any),
// with the case id (e.g. "SB-01", "BR-04", "BLK-3") in each test's name. Each case is self-contained
// (with shared harnesses such as the 12 browser test pages started in beforeAll and stopped in afterAll),
// so any single case can be run on its own.
//
// Passing `{ registrar }` in `options` registers into that registrar instead of Vitest's globals,
// so the same suite definitions can be inspected and run programmatically.
//
// `fakes` creates a fresh working fake for each suite:
//   fakes.block()                 BlockManifest with read, change (with undo) and consequential (with effect) commands (usedBy: 'both'), an item and a page
//   fakes.sandbox(opts?)          SandboxDriver; opts.can defaults to { network: true, copies: true, screen: true }
//   fakes.browser(opts?)          BrowserDriver; opts.can defaults to { click: true, signIn: true, watch: true }
//   fakes.connector()             Connector whose tools match commands.ts
//   fakes.adapter()               ChannelAdapter
//
// When a capability is false, the bracketed cases in contracts/suites.md still run (never skipped) and
// check that the driver answers NOT_ALLOWED_HERE at once and changes nothing (or omits watch/input/liveView/clone).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  BlockManifest,
  BrowserDriver,
  ChannelAdapter,
  Connector,
  SandboxDriver,
} from '../../../packages/protocol/src/index.ts';

export const HERE = join(import.meta.dirname, '../../..');
export const SUITES = 'packages/testkit/suites';

export type SuiteName = 'block' | 'sandbox' | 'browser' | 'connector' | 'adapter';

export interface SuiteRegistrar {
  describe(name: string, fn: () => void): void;
  it(name: string, fn: () => void | Promise<void>): void;
  beforeAll(fn: () => void | Promise<void>): void;
  afterAll(fn: () => void | Promise<void>): void;
  beforeEach(fn: () => void | Promise<void>): void;
  afterEach(fn: () => void | Promise<void>): void;
}

export interface SuiteOptions {
  registrar?: SuiteRegistrar;
}

export interface SandboxCapabilities {
  network?: boolean;
  copies?: boolean;
  screen?: boolean;
}

export interface SandboxSuiteOptions extends SuiteOptions {
  can?: SandboxCapabilities;
}

export interface SuiteFakes {
  block(): BlockManifest;
  sandbox(opts?: { can?: SandboxCapabilities }): SandboxDriver;
  browser(opts?: { can?: BrowserDriver['can'] }): BrowserDriver;
  connector(): Connector;
  adapter(): ChannelAdapter;
}

export interface SuitesModule {
  blockSuite(manifest: BlockManifest, options?: SuiteOptions): void;
  sandboxSuite(driver: SandboxDriver, options?: SandboxSuiteOptions): void;
  browserSuite(driver: BrowserDriver, options?: SuiteOptions): void;
  connectorSuite(connector: Connector, options?: SuiteOptions): void;
  adapterSuite(adapter: ChannelAdapter, options?: SuiteOptions): void;
  fakes: SuiteFakes;
}

const notBuilt = (what: string): Error => new Error(`not built: F17. ${what}`);

const SUITE_FNS = ['blockSuite', 'sandboxSuite', 'browserSuite', 'connectorSuite', 'adapterSuite'] as const;
const FAKE_FNS = ['block', 'sandbox', 'browser', 'connector', 'adapter'] as const;

export const suitesDoor = (): string => {
  const path = join(HERE, SUITES, 'index.ts');
  if (!existsSync(path)) throw notBuilt(`There is no ${SUITES}/index.ts`);
  return path;
};

export const loadSuites = async (): Promise<SuitesModule> => {
  const door = suitesDoor();
  const mod = (await import(/* @vite-ignore */ pathToFileURL(door).href)) as Partial<SuitesModule>;
  for (const name of SUITE_FNS) {
    if (typeof mod[name] !== 'function') throw notBuilt(`${SUITES}/index.ts gives no ${name}`);
  }
  const fakes = mod.fakes;
  if (!fakes || typeof fakes !== 'object') throw notBuilt(`${SUITES}/index.ts gives no fakes`);
  for (const name of FAKE_FNS) {
    if (typeof fakes[name] !== 'function') throw notBuilt(`${SUITES}/index.ts gives no fakes.${name}`);
  }
  return mod as SuitesModule;
};
