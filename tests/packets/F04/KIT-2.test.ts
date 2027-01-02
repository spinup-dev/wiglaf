// KIT-2: every port has a fake that passes the same suite as the real thing.
// Lists every port in ports.ts, compute.ts, models.ts and services.ts (plus ScreenMaker referenced by Doors),
// checks that packages/testkit exports a typed fake and a reusable contract suite for each, verifies fakeDoors(),
// verifies every fake passes its suite while broken implementations fail it, and checks the still clock and core fakes.
import { describe, expect, it } from 'vitest';
import type { BrowserDriver, SandboxDriver } from '../../../contracts/protocol/compute.ts';
import type { WorkspaceId } from '../../../contracts/protocol/ids.ts';
import type { ModelRouter } from '../../../contracts/protocol/models.ts';
import type { Audit, Budget, FileStore, SearchIndex, Vault } from '../../../contracts/protocol/ports.ts';
import {
  CREATED_BY,
  type Doors,
  type Files,
  type Memory,
  type WorkStore,
} from '../../../contracts/protocol/services.ts';
import {
  checkAudit,
  checkBrowserDriver,
  checkBudget,
  checkClock,
  checkFileStore,
  checkFiles,
  checkIdSource,
  checkMemory,
  checkModelRouter,
  checkSandboxDriver,
  checkSearchIndex,
  checkVault,
  checkWorkStore,
} from './behaviors.ts';
import {
  compile,
  doorOf,
  findClock,
  findDoors,
  findFake,
  findIdSource,
  findSuite,
  openTestkit,
  PROTOCOL,
  TESTKIT,
} from './built.ts';
import { discoverPorts, PORTS, type PortSpec } from './ports.ts';
import { failingResultBroken, hasResultMethod, throwingBroken } from './stubs.ts';

const typeProgramFor = (mod: Record<string, unknown>): Record<string, string> => {
  const shapes = doorOf(PROTOCOL);
  const kit = doorOf(TESTKIT);
  const imports = PORTS.map((port) => port.name).join(', ');
  const fakeImports = [...new Set(PORTS.map((port) => findFake(mod, port.name).exportName))].join(', ');
  const lines = PORTS.flatMap((port, i) => {
    const binding = findFake(mod, port.name);
    const expr = binding.isClass ? `new ${binding.exportName}()` : `${binding.exportName}()`;
    return [
      `export const fake${i}: ${port.name} = ${expr};`,
      `export const suite${i}: (make: () => ${port.name} | Promise<${port.name}>) => Promise<void> = portSuites.${port.name};`,
    ];
  });
  const clock = findFake(mod, 'Clock');
  const clockExpr = clock.isClass ? `new ${clock.exportName}()` : `${clock.exportName}()`;
  return {
    all: [
      `import type { Doors, ${imports} } from '${shapes}';`,
      `import { fakeDoors, portSuites, ${fakeImports} } from '${kit}';`,
      'export const doors: Doors = fakeDoors();',
      ...lines,
    ].join('\n'),
    bad: [
      `import type { FileStore } from '${shapes}';`,
      `import { ${clock.exportName} } from '${kit}';`,
      `export const wrong: FileStore = ${clockExpr};`,
    ].join('\n'),
  };
};

const runDoorSuite = async (
  mod: Record<string, unknown>,
  makeDoors: () => Doors,
  sample: Doors,
  port: PortSpec,
): Promise<void> => {
  if (!port.door) return;
  const key = port.door.key as keyof Doors;
  const suite = findSuite(mod, port.name);
  if (!port.door.isArray) {
    await suite(() => makeDoors()[key]);
    return;
  }
  const count = (sample[key] as readonly unknown[]).length;
  for (let i = 0; i < count; i++) await suite(() => (makeDoors()[key] as readonly unknown[])[i]);
};

describe('KIT-2', () => {
  it('lists every port in ports.ts, compute.ts, models.ts and services.ts', () => {
    const names = new Set(PORTS.map((port) => port.name));
    const doorKeys = new Set(PORTS.flatMap((port) => (port.door ? [port.door.key] : [])));
    expect(PORTS.length).toBeGreaterThanOrEqual(48);
    expect([...doorKeys].sort()).toEqual(Object.keys(CREATED_BY).sort());
    for (const required of [
      'Clock',
      'IdSource',
      'SandboxDriver',
      'BrowserDriver',
      'ModelRouter',
      'ScreenMaker',
      'Tool',
      'WorkStore',
      'SharedStore',
    ]) {
      expect(names.has(required)).toBe(true);
    }
    for (const dataOnly of ['Lease', 'Caller', 'PlanLimits', 'SpendFor', 'ModelCandidate', 'Need', 'Doors']) {
      expect(names.has(dataOnly)).toBe(false);
    }
  });

  it('discovers a planted port and ignores a planted data interface', () => {
    const found = discoverPorts({
      'ports.ts':
        'export interface PlantedPort { ping(): Promise<void>; }\nexport interface PlantedDto { id: string; }\n',
    });
    expect(found.map((port) => port.name)).toEqual(['PlantedPort']);
  });

  it('exports a fake and a suite for every listed port', async () => {
    const mod = await openTestkit();
    findDoors(mod);
    for (const port of PORTS) {
      findFake(mod, port.name);
      findSuite(mod, port.name);
    }
  });

  it('type-checks fakeDoors(), every port fake and every port suite against @app/protocol', async () => {
    const mod = await openTestkit();
    const said = compile(typeProgramFor(mod));
    expect(said.all).toEqual([]);
    expect(said.bad?.length).toBeGreaterThan(0);
    expect(said.bad?.[0]).toContain('error TS2');
  });

  it('provides a complete, isolated Doors bag from fakeDoors() whose doors pass their suites', async () => {
    const mod = await openTestkit();
    const makeDoors = findDoors(mod);
    const first = makeDoors();
    const second = makeDoors();
    expect(Object.keys(first).sort()).toEqual(Object.keys(CREATED_BY).sort());
    expect(first.connectors.length).toBeGreaterThan(0);
    expect(first.exporters.length).toBeGreaterThan(0);
    expect(first.adapters.length).toBeGreaterThan(0);
    const saved = await first.store.put('ws-iso' as WorkspaceId, new TextEncoder().encode('isolated'));
    expect((await second.store.get('ws-iso' as WorkspaceId, saved.key)).ok).toBe(false);
    for (const port of PORTS) await runDoorSuite(mod, makeDoors, first, port);
  });

  it.each(PORTS.map((port) => [port.name, port] as const))(
    '%s has a fake that passes its suite and a suite that rejects broken stubs',
    async (_, port: PortSpec) => {
      const mod = await openTestkit();
      const fake = findFake(mod, port.name);
      const suite = findSuite(mod, port.name);
      await suite(() => fake.make());
      await expect(suite(() => throwingBroken(port))).rejects.toThrow();
      if (hasResultMethod(port)) {
        await expect(suite(() => failingResultBroken(port, fake.make()))).rejects.toThrow();
      }
    },
  );

  it('gives a clock that stands still and a deterministic id source', async () => {
    const mod = await openTestkit();
    await checkClock(findClock(mod));
    checkIdSource(findIdSource(mod));
  });

  it('gives stateful fakes for core ports across ports.ts, compute.ts, models.ts and services.ts', async () => {
    const mod = await openTestkit();
    const of = <T>(name: string): T => findFake(mod, name).make() as T;
    await checkFileStore(of<FileStore>('FileStore'));
    await checkAudit(of<Audit>('Audit'));
    await checkSearchIndex(of<SearchIndex>('SearchIndex'));
    await checkBudget(of<Budget>('Budget'));
    await checkVault(of<Vault>('Vault'));
    await checkSandboxDriver(of<SandboxDriver>('SandboxDriver'));
    await checkBrowserDriver(of<BrowserDriver>('BrowserDriver'));
    await checkModelRouter(of<ModelRouter>('ModelRouter'));
    await checkMemory(of<Memory>('Memory'));
    await checkFiles(of<Files>('Files'));
    await checkWorkStore(of<WorkStore>('WorkStore'));
  });
});
