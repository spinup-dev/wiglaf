// Web pages draw from this world, so nothing that its front door reaches may be a part of Node.
import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { build, type Plugin } from 'vite';
import { expect, test } from 'vitest';
import { make } from './gen.ts';

const ROOT = join(import.meta.dirname, '../../..');

/** Vite puts an empty module in the place of a part of Node, so this looks before it does. */
const watchNode = (asked: string[]): Plugin => ({
  name: 'watch-node',
  enforce: 'pre',
  resolveId: (wanted, from = '') => {
    if (isBuiltin(wanted)) asked.push(`${from.replace(`${ROOT}/`, '')} imports ${wanted}`);
    return null;
  },
});
const partsOfNode = async (others: Plugin[] = []): Promise<string[]> => {
  const asked: string[] = [];
  await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [watchNode(asked), ...others],
    build: { write: false, minify: false, lib: { entry: join(import.meta.dirname, 'index.ts'), formats: ['es'] } },
  });
  // packages/protocol looks after itself: it has a test of its own front door.
  return asked.filter((line) => !line.startsWith('packages/protocol/'));
};

test('reaches no part of Node from the front door', async () => {
  expect(await partsOfNode()).toEqual([]);
}, 60_000);

test('would notice one', async () => {
  const planted: Plugin = {
    name: 'planted',
    transform: (code, id) => (id.endsWith('world/story.ts') ? `import 'node:path';\n${code}` : null),
  };
  expect(await partsOfNode([planted])).toEqual(['packages/testkit/world/story.ts imports node:path']);
}, 60_000);

test('the story in it is the one of design/, as it is now', () => {
  for (const [path, body] of Object.entries(make())) expect(readFileSync(join(ROOT, path), 'utf8')).toBe(body);
});
