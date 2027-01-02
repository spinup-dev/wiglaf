// SHP-2: registries come from folders.
//
// A new block, actor, route and product, each in its own folder, shows up in the registry that pnpm gen writes with no other edit.
// And pnpm gen --check fails when the registry is old: one of those folders was added and gen was not run again.
//
// What F14 builds, and where the folders are, is in built.ts beside this file.
import { describe, expect, it } from 'vitest';
import { copyRepo, registryText, SAMPLE_IDS, SAMPLES } from './built.ts';

const GEN = 'tools/gen/main.ts';

describe('SHP-2', () => {
  it('puts a sample block, actor, route and product in the registry with no other edit', () => {
    const repo = copyRepo();
    const first = repo.program(process.execPath, GEN);
    expect(first.ok, first.out).toBe(true);

    repo.write(SAMPLES);
    const made = repo.program(process.execPath, GEN);
    expect(made.ok, made.out).toBe(true);

    const registry = registryText(repo.root);
    for (const id of SAMPLE_IDS) expect(registry, `the registry doesn't name ${id}`).toContain(id);
    expect(registry).toContain('assistant');
    expect(registry).toContain('sales');
  });

  it('finds an old registry with pnpm gen --check', () => {
    const repo = copyRepo();
    const first = repo.program(process.execPath, GEN);
    expect(first.ok, first.out).toBe(true);
    const fresh = repo.program(process.execPath, GEN, '--check');
    expect(fresh.ok, fresh.out).toBe(true);

    repo.write(SAMPLES);
    const old = repo.program(process.execPath, GEN, '--check');
    expect(old.ok, old.out).toBe(false);
    expect(old.out).toContain('packages/registry');
    expect(old.out).toMatch(/old/i);

    const remade = repo.program(process.execPath, GEN);
    expect(remade.ok, remade.out).toBe(true);
    const again = repo.program(process.execPath, GEN, '--check');
    expect(again.ok, again.out).toBe(true);
  });
});
