// STK-2: every package has an allowed licence, or is on the named list with its proof.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { packageFaults } from '../../../tools/repo/licences.ts';
import { HERE, machineHas, prints, Repo } from './help.ts';

const RULES = JSON.parse(readFileSync(join(HERE, 'build/rules/licences.json'), 'utf8')) as Parameters<
  typeof packageFaults
>[1];
const one = (license: string, name = 'left-pad') => ({ name, versions: ['1.3.0'], license });
const faults = (license: string, name?: string): string[] => packageFaults([one(license, name)], RULES);

/** What `pnpm licenses list --json` prints: the packages of each licence. */
const listed = (...packages: ReturnType<typeof one>[]): string =>
  prints(Object.fromEntries(packages.map((p) => [p.license, [p]])));
const repoWith = (...packages: ReturnType<typeof one>[]): Repo =>
  new Repo().take('build/rules/licences.json').fake('pnpm', listed(...packages));

describe('STK-2', () => {
  it.each([
    'MIT',
    'mit',
    'Apache-2.0',
    'AGPL-3.0 OR MIT',
    '(MIT OR GPL-3.0)',
    'MIT AND ISC',
    '(MIT OR Apache-2.0) AND BSD-3-Clause',
  ])('lets %s in', (licence) => {
    expect(faults(licence)).toEqual([]);
  });
  it.each([
    'AGPL-3.0',
    'AGPL-3.0-only',
    'AGPL-3.0-or-later',
    'GPL-3.0',
    'LGPL-3.0',
    'SSPL-1.0',
    'BUSL-1.1',
    'UNLICENSED',
    'Unknown',
    '',
    'MIT AND AGPL-3.0',
    'AGPL-3.0 OR GPL-3.0',
    'SEE LICENSE IN LICENSE.md',
  ])('keeps "%s" out and names the package', (licence) => {
    expect(faults(licence)).toEqual([expect.stringContaining('left-pad 1.3.0')]);
  });

  it('lets a package on the named list in, and keeps one out that must stay out', () => {
    expect(faults('Unknown', 'khroma')).toEqual([]);
    expect(faults('Unknown', '@hyperframes/core')).toEqual([]);
    expect(faults('MIT', 'node-liblzma')).toEqual([expect.stringContaining('node-liblzma')]);
  });
  it('asks again when a package on the named list says another licence than the proof', () => {
    expect(faults('AGPL-3.0', 'khroma')).toEqual([expect.stringContaining('khroma')]);
  });
  it("doesn't take a name on the list with no proof", () => {
    const rules = { ...RULES, named: { 'left-pad': { licence: 'MIT', proof: '' } } };
    expect(packageFaults([one('Unknown')], rules)).toEqual([expect.stringContaining('left-pad')]);
  });
  it('has a proof for every name on the real list', () => {
    for (const [name, { licence, proof }] of Object.entries(RULES.named)) {
      expect(licence, name).not.toBe('');
      expect(proof.length, name).toBeGreaterThan(15);
    }
  });

  it('passes as a command when every package is allowed', () => {
    const said = repoWith(one('MIT'), one('ISC', 'once')).tool('licences');
    expect(said.out).toBe('Every licence is allowed.\n');
    expect(said.ok).toBe(true);
  });
  it.each(['AGPL-3.0', 'Unknown'])('fails as a command on one package with %s among good ones', (licence) => {
    const said = repoWith(one('MIT', 'once'), one(licence, 'planted')).tool('licences');
    expect(said.out).toMatch(/^NO\n- planted 1\.3\.0/);
    expect(said.ok).toBe(false);
  });
  it('fails when pnpm gives no list', () => {
    const said = new Repo().take('build/rules/licences.json').tool('licences');
    expect(said.ok).toBe(false);
  });

  it('keeps a crate under AGPL, and one with no licence, out', () => {
    const rules = readFileSync(join(HERE, 'build/rules/deny.toml'), 'utf8');
    const allowed = /^allow = \[(.*)\]$/m.exec(rules)?.[1] ?? '';
    expect(allowed).toContain('"MIT"');
    expect(allowed).not.toMatch(/GPL|SSPL|BUSL|Elastic/);
    if (!machineHas('cargo', 'deny', '--version')) return;
    const check = (licence: string): boolean =>
      new Repo({
        'Cargo.toml': `[package]\nname = "planted"\nversion = "0.0.0"\nedition = "2024"\n${licence}`,
        'Cargo.lock': 'version = 4\n\n[[package]]\nname = "planted"\nversion = "0.0.0"\n',
        'src/lib.rs': '',
      })
        .take('build/rules/deny.toml')
        .real('cargo')
        .program('cargo', 'deny', '--offline', 'check', '--config', 'build/rules/deny.toml', 'licenses').ok;
    expect(check('license = "MIT"\n')).toBe(true);
    expect(check('license = "AGPL-3.0-only"\n')).toBe(false);
    expect(check('')).toBe(false);
  });
});
