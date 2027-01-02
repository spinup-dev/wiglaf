// What the tests of F04 ask for, and where they find it.
//
// The front door of packages/testkit (packages/testkit/index.ts or src/index.ts, declared in package.json "exports") gives:
//   fakeDoors(): Doors                       Every door and port of contracts/protocol/services.ts, fresh and independent on each call.
//                                            Array doors (connectors, exporters, adapters) are non-empty arrays.
//   fake<Port>() or new Fake<Port>()         A fake for every port interface in contracts/protocol/{ports,compute,models,services}.ts
//                                            (plus ScreenMaker, which Doors references from screen.ts), callable with no required arguments.
//   portSuites: Record<PortName, PortSuite>  A reusable contract suite `(make: () => Port | Promise<Port>) => Promise<void>` for every port.
//                                            Each suite checks the port's contract (including happy-path Result checks where applicable) so
//                                            both the fake and any real implementation can run it, and broken stubs are rejected.
//                                            Suites may throw (for example via node:assert/strict) on any violation.
//   fakeClock(start?: Millis) / FakeClock    Implements Clock (`now(): Millis`), stands still until moved, with `advance(ms)` and `set(at)`.
//   fakeIdSource() / FakeIdSource            Implements IdSource (`next(): string`), deterministic across fresh instances.
//
// F04 owns packages/testkit only; packages/testkit/world belongs to F16 and packages/testkit/suites belongs to F17.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Millis } from '../../../contracts/protocol/ids.ts';
import type { Clock, IdSource } from '../../../contracts/protocol/ports.ts';
import type { Doors } from '../../../contracts/protocol/services.ts';
import { HERE } from './ports.ts';

export const TESTKIT = 'packages/testkit';
export const PROTOCOL = 'packages/protocol';

export type FakeClock = Clock & { advance(ms: number): unknown; set(at: Millis): unknown };
export type PortSuite<T = unknown> = (make: () => T | Promise<T>) => Promise<void>;
export type FakeBinding = { exportName: string; isClass: boolean; make: (...args: unknown[]) => unknown };

const notBuilt = (what: string): Error => new Error(`not built: F04. ${what}`);

const fromManifest = (folder: string): string[] => {
  const path = join(HERE, folder, 'package.json');
  if (!existsSync(path)) return [];
  const { exports } = JSON.parse(readFileSync(path, 'utf8')) as { exports?: string | Record<string, unknown> };
  const door = typeof exports === 'object' ? exports['.'] : exports;
  return typeof door === 'string' ? [join(folder, door)] : [];
};

/** The file that is the front door of a folder: what its package.json says, or else its index.ts. */
export const doorOf = (folder: string): string => {
  const ways = [...fromManifest(folder), `${folder}/index.ts`, `${folder}/src/index.ts`];
  const found = ways.find((path) => existsSync(join(HERE, path)));
  if (!found) throw notBuilt(`There is no front door in ${folder}`);
  return join(HERE, found);
};

export const openTestkit = async (): Promise<Record<string, unknown>> =>
  (await import(/* @vite-ignore */ pathToFileURL(doorOf(TESTKIT)).href)) as Record<string, unknown>;

const isClassValue = (fn: unknown): boolean =>
  typeof fn === 'function' && /^class\s/.test(Function.prototype.toString.call(fn));

/** Finds fake<Port> (factory) or Fake<Port> (class or factory) on the front door of packages/testkit. */
export const findFake = (mod: Record<string, unknown>, portName: string): FakeBinding => {
  const lower = `fake${portName}`;
  const upper = `Fake${portName}`;
  const exportName = typeof mod[lower] === 'function' ? lower : typeof mod[upper] === 'function' ? upper : null;
  if (!exportName) throw notBuilt(`The door of ${TESTKIT} exports neither ${lower} nor ${upper}`);
  const target = mod[exportName] as (...args: unknown[]) => unknown;
  const isClass = isClassValue(target);
  const make = (...args: unknown[]): unknown =>
    isClass ? Reflect.construct(target, args) : Reflect.apply(target, undefined, args);
  return { exportName, isClass, make };
};

export const findDoors = (mod: Record<string, unknown>): (() => Doors) => {
  if (typeof mod.fakeDoors !== 'function') throw notBuilt(`The door of ${TESTKIT} exports no fakeDoors()`);
  return mod.fakeDoors as () => Doors;
};

export const findSuite = (mod: Record<string, unknown>, portName: string): PortSuite => {
  const suites = mod.portSuites as Record<string, unknown> | undefined;
  if (!suites || typeof suites !== 'object') throw notBuilt(`The door of ${TESTKIT} exports no portSuites`);
  const suite = suites[portName];
  if (typeof suite !== 'function') throw notBuilt(`portSuites has no suite for ${portName}`);
  return suite as PortSuite;
};

export const findClock = (mod: Record<string, unknown>): ((start?: Millis) => FakeClock) => {
  const binding = findFake(mod, 'Clock');
  return (start?: Millis) => (start === undefined ? binding.make() : binding.make(start)) as FakeClock;
};

export const findIdSource = (mod: Record<string, unknown>): (() => IdSource) => {
  const binding = findFake(mod, 'IdSource');
  return () => binding.make() as IdSource;
};

/** Runs tsc on temporary files using the repo's tsconfig. Each file gets its own list of TS errors. */
export const compile = <F extends string>(files: Record<F, string>): Record<F, string[]> => {
  const folder = mkdtempSync(join(realpathSync(tmpdir()), 'types-f04-'));
  const names = Object.keys(files) as F[];
  try {
    for (const name of names) writeFileSync(join(folder, `${name}.ts`), files[name]);
    const settings = {
      extends: join(HERE, 'tsconfig.json'),
      compilerOptions: { typeRoots: [join(HERE, 'node_modules/@types')] },
      files: names.map((name) => `${name}.ts`),
      include: [],
    };
    writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify(settings));
    const ran = spawnSync(join(HERE, 'node_modules/.bin/tsc'), ['-p', folder, '--pretty', 'false'], {
      cwd: folder,
      encoding: 'utf8',
    });
    const lines = `${ran.stdout}${ran.stderr}`.split('\n').filter((line) => /error TS\d+/.test(line));
    const said = names.map((name) => [name, lines.filter((line) => line.startsWith(`${name}.ts(`))] as const);
    const others = lines.filter((line) => !names.some((name) => line.startsWith(`${name}.ts(`)));
    if (others.length || (ran.status !== 0 && !lines.length))
      throw new Error(`The compiler stopped at something else: ${others.join('\n') || ran.error}`);
    return Object.fromEntries(said) as Record<F, string[]>;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};
