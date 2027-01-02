// OPS-9 "compose.ts that reads the folder compose/": the loader discovers pieces in filename order
// and imports them. Fixtures are plain ESM .js files with their own package.json type=module, so
// the check needs no TypeScript transform of files outside the repo.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { expect } from 'vitest';
import { type ComposeLoader, composeLoaderPath, openModule, type ProgramSpec } from './built.ts';

const FIXTURE_A = 'export default { id: "g1", order: 1 };\n';
const FIXTURE_B = 'export const note = "second";\nexport default { id: "g2", order: 2 };\n';

export async function composeLoaderContract(program: ProgramSpec): Promise<void> {
  const loader = await openModule<ComposeLoader>(composeLoaderPath(program));
  expect(typeof loader.composeEntries, `${program.id}/src/compose.ts exports composeEntries`).toBe('function');
  expect(typeof loader.loadCompose, `${program.id}/src/compose.ts exports loadCompose`).toBe('function');

  const dir = mkdtempSync(join(tmpdir(), 'f15-compose-'));
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ type: 'module' }));
    writeFileSync(join(dir, 'g2-b.js'), FIXTURE_B);
    writeFileSync(join(dir, 'g1-a.js'), FIXTURE_A);
    writeFileSync(join(dir, 'notes.txt'), 'not a module');
    writeFileSync(join(dir, 'g3.test.js'), 'export default { id: "test" };\n');
    writeFileSync(join(dir, 'g5.d.ts'), 'export {};\n');
    mkdirSync(join(dir, 'nested'));
    writeFileSync(join(dir, 'nested', 'g4.js'), 'export default { id: "nested" };\n');

    const entries = loader.composeEntries(dir).map((path) => basename(path));
    expect(entries, 'top-level module pieces only, sorted by filename, tests excluded').toEqual(['g1-a.js', 'g2-b.js']);

    const pieces = await loader.loadCompose<{ id?: string; order?: number }>(dir);
    expect(pieces.map((piece) => piece?.id)).toEqual(['g1', 'g2']);
    expect(pieces[0]?.order).toBe(1);
    expect(pieces[1]?.order).toBe(2);

    expect(loader.composeEntries(join(dir, 'missing')), 'a missing folder is an empty list').toEqual([]);
    await expect(loader.loadCompose(join(dir, 'missing'))).resolves.toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // The default folder is this program's own src/compose; before the I packets it may be missing/empty.
  const own = loader.composeEntries();
  expect(Array.isArray(own), 'composeEntries() with no argument reads the program compose/ folder').toBe(true);
}
