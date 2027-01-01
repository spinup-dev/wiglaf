// SHP-1, SHP-3, COD-10: which way imports go, with build/rules/layers.cjs. And nothing the server starts ever reaches React, by any way.
import { command, files, run } from './run.ts';
import { serverFaults } from './server.ts';

type Found = { summary: { violations: { from: string; to: string; rule: { name: string; severity: string } }[] } };

export const layerFaults = async (): Promise<string[]> => {
  const folders = ['apps', 'services', 'packages', 'products', 'tools'].filter(
    (folder) => files(new RegExp(`^${folder}/.*\\.(ts|tsx|mts|mjs|js)$`)).length,
  );
  const asked = run('depcruise', ['--config', 'build/rules/layers.cjs', '--output-type', 'json', ...folders]);
  if (!asked.data.trim().startsWith('{')) return [`dependency-cruiser didn't answer: ${asked.out.slice(0, 500)}`];
  const found = JSON.parse(asked.data) as Found;
  const broken = found.summary.violations
    .filter((v) => v.rule.severity === 'error')
    .map((v) => `${v.rule.name}: ${v.from} imports ${v.to}`);
  return [...broken, ...(await serverFaults())];
};
await command(import.meta.url, layerFaults, 'Every import goes the right way.');
