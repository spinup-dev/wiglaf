// Section 3.3 and writing-code, Before you write. tools/find.ts:6 misses named re-exports.
// A builder searching by the public name gets told the package has no such export.
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { HERE, Repo } from '../help.ts';

it('finds a function by its public alias at the package door', () => {
  const path = 'packages/memory/index.ts';
  const repo = new Repo({
    [path]: "export { recall as recallNotes } from './recall.ts';\n",
    'packages/memory/recall.ts': 'export const recall = () => [];\n',
  }).take('design/parts.json', 'design/motion.json', 'design/icons.json');
  const result = repo.program('node', join(HERE, 'tools/find.ts'), 'recallNotes');
  expect(result.ok).toBe(true);
  expect(result.out).toMatch(/^recallNotes\s+packages\/memory\/index\.ts$/m);
});
