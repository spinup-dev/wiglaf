// The slower half of the gate: unit tests of what changed, pictures in a browser, and faults planted in the code.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { files, ROOT, run, there } from '../repo/run.ts';
import { changedFiles, type Job } from './job.ts';
import type { Result } from './tests.ts';

/** Vitest follows the imports: a test runs when anything below it changed. */
export const unitFaults = ({ base }: Job): string[] => {
  const ran = run('vitest', ['run', 'packages', 'services', 'apps', 'products', '--changed', base]);
  return ran.ok ? [] : [ran.out.slice(-6000)];
};

const hasBrowser = (): boolean => {
  const folder = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), '.cache/ms-playwright');
  return existsSync(folder) && readdirSync(folder).some((name) => name.startsWith('chromium'));
};
const IN_A_BROWSER = new Set(['visual', 'e2e', 'a11y']);
/** Every picture and movement of the packet, and its own .spec.ts files. */
export const pictureFaults = (job: Job): string[] => {
  const wanted = job.tests.filter((t) => t.from === 'picture' || t.from === 'motion' || IN_A_BROWSER.has(t.kind));
  const config = 'tests/visual/playwright.config.ts';
  if (!wanted.length) return [];
  if (!there(config)) return job.packet.screens.length ? [`${config} isn't there yet. F06 makes it`] : [];
  if (!hasBrowser()) return process.env.CI ? ['This machine has no Chromium for Playwright'] : [];
  const ran = run('playwright', ['test', '-c', config], { PACKET: job.packet.id });
  return ran.ok ? [] : [ran.out.slice(-6000)];
};

/** Lines a browser test wrote: one for each picture, movement and rule. */
export const pictureResults = (): Result[] => {
  const path = join(ROOT, 'test-results/pictures.jsonl');
  return existsSync(path)
    ? readFileSync(path, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Result)
    : [];
};

/** At least 70% of the faults that Stryker plants in the rules (domain/) must be caught. Only the files this job changed. */
export const mutationFaults = (job: Job): string[] => {
  const changed = new Set(changedFiles(job.base).map((c) => c.path));
  const rules = files(/\/domain\/.+\.ts$/).filter((path) => changed.has(path) && !/\.test\.ts$/.test(path));
  if (!rules.length || !there('build/rules/stryker.json')) return [];
  const ran = run('stryker', ['run', 'build/rules/stryker.json', '--mutate', rules.join(',')]);
  return ran.ok ? [] : [ran.out.slice(-4000)];
};
