// Faults: ways to switch a check off that no check notices. A builder can use each of them inside the packet's own folder.
//   biome.json:7, build/rules/jscpd.json, build/rules/knip.json:11  **/generated* also leaves out generated-by-hand.ts, and made.txt
//                                                                    doesn't know that name. So nobody asks who made it
//   tools/repo/ignores.ts:5  a biome.json of a package's own, @public for knip, gitleaks:allow, and allow() inside cfg_attr
import { describe, expect, it } from 'vitest';
import { greenRepo, type Repo } from '../help.ts';

const ANY = 'export const fact = (a: any): string => String(a);\n';
const OFF = '{ "root": false, "linter": { "enabled": false }, "formatter": { "enabled": false } }\n';
/** Everything that looks for this: Biome, and the list of ignores. */
const isFound = (repo: Repo): boolean => !repo.lint().ok || !repo.tool('ignores').ok;

describe('a switched off check', () => {
  it('is found: a file by hand whose name only begins with "generated"', () => {
    expect(isFound(greenRepo().write({ 'packages/memory/by-hand.ts': ANY }))).toBe(true);
    expect(isFound(greenRepo().write({ 'packages/memory/generated-by-hand.ts': ANY }))).toBe(true);
  });
  it("is found: a package's own biome.json that turns the lint off", () => {
    expect(isFound(greenRepo().write({ 'packages/memory/biome.json': OFF, 'packages/memory/fact.ts': ANY }))).toBe(
      true,
    );
  });
  it('is found: an unused export that says @public', () => {
    const half = 'export const half = (a: number): number => a / 2;\n';
    const knip = (mark: string): boolean => {
      const repo = greenRepo().write({ 'tools/small/half.ts': `${half}${mark}export const forgotten = 1;\n` });
      const said = repo.bin('knip', '--config', 'build/rules/knip.json', '--no-progress');
      return !said.ok || !repo.tool('ignores').ok;
    };
    expect(knip('')).toBe(true);
    expect(knip('/** @public */\n')).toBe(true);
  });
  it('is found: allow() inside cfg_attr', () => {
    const body = '#[cfg_attr(all(), allow(dead_code))]\nfn later() {}\n';
    expect(greenRepo().write({ 'crates/core/src/lib.rs': body }).tool('ignores').ok).toBe(false);
  });
  it('is found: gitleaks:allow beside a key, or gitleaks is told to take no notice of it', () => {
    const repo = greenRepo().write({ 'packages/memory/key.ts': "export const key = 'a key'; // gitleaks:allow\n" });
    repo.fake(
      'gitleaks',
      "process.exitCode = process.argv[2] === 'version' || !process.argv.includes('--ignore-gitleaks-allow') ? 0 : 1;",
    );
    expect(repo.tool('ignores').ok && repo.tool('secrets').ok).toBe(false);
  });
});
