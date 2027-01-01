// SHP-1, SHP-3, COD-10: which way imports go, with build/rules/layers.cjs. And nothing the server starts ever reaches React, by any way.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cruise, type ICruiseOptions, type IFlattenedRuleSet } from 'dependency-cruiser';
import { command, files, ROOT } from './run.ts';
import { serverFaults } from './server.ts';

type Rule = { name?: string; severity?: string };
type Config = { forbidden: Rule[]; designForbidden?: Rule[]; options?: ICruiseOptions };
type Found = { summary: { violations: { from: string; to: string; rule: { name: string; severity: string } }[] } };

const readConfig = (): Config => createRequire(import.meta.url)(join(ROOT, 'build/rules/layers.cjs')) as Config;
const cruiseOptions = (config: Config): ICruiseOptions => {
  const { options = {}, designForbidden = [], ...rules } = config;
  const ruleSet = { ...rules, forbidden: [...rules.forbidden, ...designForbidden] } as IFlattenedRuleSet;
  return { ...options, ruleSet, validate: true, outputType: 'json' };
};
export const layerFaults = async (): Promise<string[]> => {
  const folders = ['apps', 'services', 'packages', 'products', 'tools'].filter(
    (folder) => files(new RegExp(`^${folder}/.*\\.(ts|tsx|mts|mjs|js)$`)).length,
  );
  let asked: string;
  try {
    const result = await cruise(folders, cruiseOptions(readConfig()));
    asked = typeof result.output === 'string' ? result.output : '';
  } catch (error) {
    return [`dependency-cruiser didn't answer: ${String(error).slice(0, 500)}`];
  }
  if (!asked.trim().startsWith('{')) return [`dependency-cruiser didn't answer: ${asked.slice(0, 500)}`];
  const found = JSON.parse(asked) as Found;
  const broken = found.summary.violations
    .filter((v) => v.rule.severity === 'error')
    .map((v) => `${v.rule.name}: ${v.from} imports ${v.to}`);
  return [...broken, ...(await serverFaults())];
};
await command(import.meta.url, layerFaults, 'Every import goes the right way.');
