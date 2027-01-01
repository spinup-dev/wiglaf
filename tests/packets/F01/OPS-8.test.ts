// OPS-8: no secret in the repo, now or in its history. gitleaks looks. Without it, CI doesn't pass.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { greenRepo, HERE, machineHas, Repo, under } from './help.ts';

/** Made up, and never written in one piece, so gitleaks doesn't find this file. */
const KEY = ['wk_live_', 'Zx81Qm47Lp20Vb93Tn65Rc18Ys'].join('');
const FILE = 'packages/memory/settings.ts';
const PLANTED = { [FILE]: `export const key = '${KEY}';\n` };
const CLEAN = { [FILE]: 'export const key = process.env.KEY;\n' };

const repoWith = (files: Record<string, string>): Repo =>
  new Repo(files).take('build/rules/gitleaks.toml').commit('First');
const withHistory = (): Repo => repoWith(PLANTED).write(CLEAN).commit('Takes the key out again');

/** Stands in for gitleaks: "git" reads the whole history, "dir" the files that are there. It answers as gitleaks does. */
const STAND_IN = `const { execSync } = require('node:child_process');
const how = process.argv[2];
const seen = how === 'git' ? execSync('git log -p --all', { encoding: 'utf8' })
  : how === 'dir' ? execSync('git ls-files -co --exclude-standard | xargs cat', { encoding: 'utf8' }) : '';
if (!process.argv.includes('build/rules/gitleaks.toml') && how !== 'version') process.exit(2);
if (/wk_live_[A-Za-z0-9]{24,}/.test(seen)) { process.stdout.write('leaks found: 1, in ' + how); process.exit(1); }`;

const HAS_GITLEAKS = machineHas('gitleaks', 'version');
const look = (repo: Repo) =>
  (HAS_GITLEAKS ? repo.real('gitleaks') : repo.fake('gitleaks', STAND_IN)).tool('secrets', { CI: '1' });

describe('OPS-8', () => {
  it('passes when there is no key, now or before', () => {
    expect(look(repoWith(CLEAN))).toEqual({ ok: true, out: 'No secret, now or in the history.\n' });
  });
  it('finds a planted key in a file that was committed', () => {
    const said = look(repoWith(PLANTED));
    expect(said.out).toMatch(/^NO\n/);
    expect(said.ok).toBe(false);
  });
  it('finds a key that nobody has committed yet', () => {
    expect(look(repoWith(CLEAN).write(PLANTED)).ok).toBe(false);
  });
  it('finds a key that was taken out again, in the history', () => {
    expect(look(withHistory()).ok).toBe(false);
  });
  it('never writes the key it found into the log', () => {
    expect(look(repoWith(PLANTED)).out).not.toContain(KEY);
  });

  it("knows the form of our own key, beside gitleaks' own list", () => {
    const rules = readFileSync(join(HERE, 'build/rules/gitleaks.toml'), 'utf8');
    const form = /regex = '''(.+)'''/.exec(rules)?.[1] ?? 'no regex there';
    expect(new RegExp(form).test(PLANTED[FILE] ?? '')).toBe(true);
    expect(rules).toMatch(/^useDefault = true$/m);
  });
  it('refuses to pass in CI without gitleaks', () => {
    const said = repoWith(CLEAN).tool('secrets', { CI: '1' });
    expect(said.out).toMatch(/^NO\n- gitleaks is missing/);
    expect(said.ok).toBe(false);
  });
  it("says that it didn't look when gitleaks is missing elsewhere", () => {
    expect(repoWith(PLANTED).tool('secrets').out).toContain('Not looked at');
  });
  it('is part of pnpm gate', () => {
    expect(under('secrets', greenRepo().gate({ CI: '1' }).out)).toContain('gitleaks is missing');
  });
});
