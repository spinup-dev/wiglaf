// STK-5: a package with a known serious hole doesn't come in, also below a package we picked.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { holeFaults } from '../../../tools/repo/holes.ts';
import { type Env, greenRepo, HERE, json, prints, Repo } from './help.ts';

type Hole = Parameters<typeof holeFaults>[0][number];
const hole = (more: Partial<Hole> = {}): Hole => ({
  module_name: 'planted',
  severity: 'high',
  title: 'Runs what a stranger sends',
  vulnerable_versions: '<2.0.0',
  github_advisory_id: 'GHSA-made-up',
  findings: [{ version: '1.0.0' }],
  ...more,
});
const WHY = 'It only reads files we ship. Look again at each new version';

/** A repo whose npm list, which is a fake, answers with these holes. */
const repoWith = (holes: Hole[], accepted: Env = {}): Repo =>
  new Repo({ 'build/stack.json': json({ pnpm: { accepted } }) })
    .take('build/rules/deny.toml')
    .fake('pnpm', prints({ advisories: Object.fromEntries(holes.map((h, i) => [i, h])) }, holes.length ? 1 : 0));

describe('STK-5', () => {
  it.each(['high', 'critical'])('names a package with a %s hole', (severity) => {
    expect(holeFaults([hole({ severity })], {})).toEqual([
      expect.stringMatching(/planted.*Runs what a stranger sends/),
    ]);
  });
  it('lets a small hole pass, and a serious one that is accepted with its reason', () => {
    expect(holeFaults([hole({ severity: 'moderate' }), hole({ severity: 'low' })], {})).toEqual([]);
    expect(holeFaults([hole()], { 'planted 1.0.0': WHY })).toEqual([]);
  });
  it('accepts one version, and not another one that is there too', () => {
    const both = hole({ findings: [{ version: '1.0.0' }, { version: '1.5.0' }] });
    expect(holeFaults([both], { 'planted 1.0.0': WHY })).toHaveLength(1);
  });
  it("doesn't accept a hole that says nowhere which version has it", () => {
    expect(holeFaults([hole({ findings: [] })], { 'planted 1.0.0': WHY })).toHaveLength(1);
  });
  it("doesn't take an exception with no reason", () => {
    expect(holeFaults([hole()], { 'planted 1.0.0': '' })).toHaveLength(1);
  });
  it('has a reason for each real exception', () => {
    const stack = JSON.parse(readFileSync(join(HERE, 'build/stack.json'), 'utf8')) as { pnpm: { accepted?: Env } };
    for (const [name, why] of Object.entries(stack.pnpm.accepted ?? {})) expect(why.length, name).toBeGreaterThan(15);
  });

  it('passes as a command when nothing is known, or what is known was accepted', () => {
    expect(repoWith([]).tool('holes')).toEqual({ ok: true, out: 'No serious hole is known in any package.\n' });
    expect(repoWith([hole()], { 'planted 1.0.0': WHY }).tool('holes').ok).toBe(true);
  });
  it('fails as a command on a planted hole', () => {
    const said = repoWith([hole()]).tool('holes');
    expect(said.out).toMatch(/^NO\n- planted <2\.0\.0/);
    expect(said.ok).toBe(false);
  });
  it.each([
    ["can't be reached", prints('getaddrinfo ENOTFOUND', 1)],
    ['answers with an error', prints({ error: { message: 'too many requests' } }, 1)],
  ])('fails when the npm list %s', (_, answer) => {
    const said = repoWith([]).fake('pnpm', answer).tool('holes');
    expect(said.out).toContain("npm's list can't be asked");
    expect(said.ok).toBe(false);
  });
  it("asks RustSec's list too, and fails on what it finds", () => {
    const repo = repoWith([]).write({ 'Cargo.lock': 'version = 4\n' });
    repo.fake('cargo', prints('error[vulnerability]: planted crate, RUSTSEC-2027-0001', 1));
    const said = repo.tool('holes');
    expect(said.out).toContain('RUSTSEC-2027-0001');
    expect(said.ok).toBe(false);
    repo.fake('cargo', "process.exitCode = process.argv[2] === 'deny' && process.argv.includes('check') ? 0 : 1;");
    expect(repo.tool('holes').ok).toBe(true);
  });
  it('is part of pnpm gate, so a package with a hole never comes in', () => {
    const answers = `const asked = process.argv.slice(2).join(' ');
      const holes = ${JSON.stringify({ advisories: { 1: hole() } })};
      process.stdout.write(JSON.stringify(asked.startsWith('audit') ? holes : {}));
      process.exitCode = asked.startsWith('audit') ? 1 : 0;`;
    expect(greenRepo().fake('pnpm', answers).gate().out).toContain('planted <2.0.0');
  });
});
