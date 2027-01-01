// Fault: tools/repo/run.ts:50. Started by a path that goes through a link, such as /tmp/... on a Mac, a check takes itself for an import.
// It looks at nothing, says nothing and ends with 0, which reads as a pass.
import { symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { greenRepo, HERE } from '../help.ts';

it('a check that is started through a link still looks', () => {
  const repo = greenRepo().write({ '.node-version': '1.2.3\n' });
  const link = join(dirname(repo.root), 'link');
  symlinkSync(HERE, link);
  expect(repo.program('node', join(HERE, 'tools/repo/stack.ts')).ok).toBe(false);
  expect(repo.program('node', join(link, 'tools/repo/stack.ts')).ok).toBe(false);
});
