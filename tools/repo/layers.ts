// SHP-1, SHP-3, COD-10: which way imports go, with build/rules/layers.cjs. And nothing the server starts ever reaches React, by any way.
import { command, foldersIn, run } from './run.ts';

type Module = { source: string; dependencies: { resolved: string; typeOnly?: boolean; dependencyTypes?: string[] }[] };
type Found = {
  modules: Module[];
  summary: { violations: { from: string; to: string; rule: { name: string; severity: string } }[] };
};
const SERVER = /^(services\/|packages\/protocol\/)/;
const REACT = /(^|\/)node_modules\/(react|react-dom|react-native)\//;

/** From each file of the server along every import that is there at run time. The first way to React is a fault. */
export const waysToReact = (modules: Module[]): string[] => {
  const next = new Map(
    modules.map((m) => [
      m.source,
      m.dependencies.filter((d) => !d.typeOnly && !d.dependencyTypes?.includes('type-only')).map((d) => d.resolved),
    ]),
  );
  const walk = (at: string, way: string[], seen: Set<string>): string[] | undefined => {
    if (REACT.test(at)) return [...way, at];
    if (seen.has(at)) return undefined;
    seen.add(at);
    for (const to of next.get(at) ?? []) {
      const found = walk(to, [...way, at], seen);
      if (found) return found;
    }
    return undefined;
  };
  return modules
    .filter((m) => SERVER.test(m.source) && !/\.test\.ts$/.test(m.source))
    .flatMap((m) => walk(m.source, [], new Set())?.join(' > ') ?? []);
};

export const layerFaults = (): string[] => {
  const folders = ['apps', 'services', 'packages', 'products', 'tools'].filter((f) => foldersIn(f).length);
  const asked = run('depcruise', ['--config', 'build/rules/layers.cjs', '--output-type', 'json', ...folders]);
  if (!asked.data.trim().startsWith('{')) return [`dependency-cruiser didn't answer: ${asked.out.slice(0, 500)}`];
  const found = JSON.parse(asked.data) as Found;
  const broken = found.summary.violations
    .filter((v) => v.rule.severity === 'error')
    .map((v) => `${v.rule.name}: ${v.from} imports ${v.to}`);
  return [...broken, ...waysToReact(found.modules).map((way) => `The server reaches React: ${way}`)];
};
await command(import.meta.url, layerFaults, 'Every import goes the right way.');
