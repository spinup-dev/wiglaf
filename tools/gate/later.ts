// The slower half of the gate: unit tests of what changed, pictures in a browser, and faults planted in the code.
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { files, passedOver, ROOT, run, there } from '../repo/run.ts';
import { isBeforeF18, PHONE, phoneNotes } from './before-f18.ts';
import { changedFiles, type Job, type Test } from './job.ts';
import type { Result } from './tests.ts';

export const rustTests = (folders: string[]): string[] =>
  folders
    .map((folder) => `${folder}/Cargo.toml`)
    .filter(there)
    .flatMap((path) => {
      const ran = run('cargo', ['test', '--locked', '--manifest-path', path]);
      return ran.ok ? [] : [`${path}: ${ran.out.slice(-6000)}`];
    });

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
const DRAWN = new Set(['picture', 'part', 'motion']);
const CONFIG = { web: 'tests/visual/playwright.config.ts', phone: PHONE };
/** Green isn't enough: each picture, part and movement has to be among the results, or nobody looked at it. */
const notLookedAt = (wanted: Test[]): string[] => {
  const passed = new Set(pictureResults().flatMap((r) => (r.status === 'pass' ? [r.id] : [])));
  return wanted.filter((t) => DRAWN.has(t.from) && !passed.has(t.id)).map((t) => `${t.id} was never looked at`);
};
const wantedOf = (job: Job): Test[] => job.tests.filter((t) => DRAWN.has(t.from) || IN_A_BROWSER.has(t.kind));
const phoneOf = (job: Job): Test[] => wantedOf(job).filter((t) => t.on === 'phone');
export const pictureNotes = (job: Job): string[] => [
  ...(wantedOf(job).some((t) => t.on !== 'phone') && !hasBrowser()
    ? passedOver('pictures and movements', 'Chromium for Playwright')
    : []),
  ...phoneNotes(job, phoneOf(job)),
];
const webFaults = (job: Job, ofWeb: Test[], specs: string[]): string[] => {
  if (!ofWeb.length && !specs.length) return [];
  if (!there(CONFIG.web)) return [`${CONFIG.web} isn't there yet. F06 makes it`];
  if (!hasBrowser()) return process.env.CI ? ['This machine has no Chromium for Playwright'] : [];
  const ran = run('tests/node_modules/.bin/playwright', ['test', '-c', CONFIG.web, '--pass-with-no-tests'], {
    PACKET: job.packet.id,
  });
  if (ran.ok || onlyFoundFailed(job, specs)) return notLookedAt(ofWeb);
  return [ran.out.slice(-6000)];
};
const phoneFaults = (job: Job, ofPhone: Test[]): string[] => {
  if (!ofPhone.length || isBeforeF18(job)) return [];
  const ran = run(CONFIG.phone, [], { PACKET: job.packet.id });
  if (!ran.ok) return [ran.out.slice(-6000)];
  return notLookedAt(ofPhone);
};
/** Every picture, part and movement of the packet, and its own .spec.ts files. */
export const pictureFaults = (job: Job): string[] => {
  rmSync(join(ROOT, PICTURES), { force: true });
  const wanted = wantedOf(job);
  const specs = files(/\.spec\.ts$/).filter((path) => path.startsWith(`${job.packet.tests}/`));
  const ofPhone = phoneOf(job);
  const ofWeb = wanted.filter((t) => t.on !== 'phone');
  const phone = ofPhone.length && !there(CONFIG.phone) ? [`${CONFIG.phone} isn't there yet. F18 makes it`] : [];
  // Web first, then the phone, so each is judged by the results it wrote.
  const web = webFaults(job, ofWeb, specs);
  const handset = phone.length ? [] : phoneFaults(job, ofPhone);
  return [...phone, ...web, ...handset];
};
const onlyFoundFailed = (job: Job, specs: string[]): boolean => {
  if (job.kind !== 'check') return false;
  const found = new Set(
    specs
      .filter((path) => path.startsWith(`${job.packet.tests}/found/`))
      .map((path) =>
        path
          .split('/')
          .at(-1)
          ?.replace(/\.spec\.ts$/, ''),
      ),
  );
  const failed = pictureResults().filter((r) => r.status === 'fail');
  return failed.length > 0 && failed.every((r) => found.has(r.id) && !job.tests.some((t) => t.id === r.id));
};
const PICTURES = 'test-results/pictures.jsonl';

/** Lines a browser test wrote: one for each picture, movement and rule. */
export const pictureResults = (): Result[] => {
  const path = join(ROOT, PICTURES);
  return existsSync(path)
    ? readFileSync(path, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Result)
    : [];
};

/** Stryker plants its faults in the files themselves, and puts them back. Killed in the middle it can't, and then only what git has is safe. */
const unsafe = (rules: string[]): string[] =>
  process.env.CI || !rules.length
    ? []
    : run('git', ['status', '--porcelain', '--', ...rules])
        .data.split('\n')
        .filter(Boolean);
const changedRules = (job: Job): string[] => {
  const changed = new Set(changedFiles(job.base).map((c) => c.path));
  return files(/\/domain\/.+\.ts$/).filter((path) => changed.has(path) && !/\.test\.ts$/.test(path));
};
export const mutationNotes = (job: Job): string[] =>
  unsafe(changedRules(job)).length
    ? ['Not looked at: domain/ has changes that are not in a commit. Commit, and run it again']
    : [];
/** At least 70% of the faults that Stryker plants in the rules (domain/) must be caught. Only the files this job changed. */
export const mutationFaults = (job: Job): string[] => {
  const rules = changedRules(job);
  if (!rules.length || unsafe(rules).length) return [];
  const ran = run('stryker', ['run', 'build/rules/stryker.json', '--mutate', rules.join(',')]);
  return ran.ok ? [] : [ran.out.slice(-4000)];
};
