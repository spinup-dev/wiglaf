// Fault in packages/testkit/world: story.ts reads design/story.json with node:fs, and make/files.ts hashes with
// node:crypto. queryWorld pulls both in, so a page can't even ask a world that was made for it somewhere else.
// Rule: contracts/protocol/client.ts ("packages/testkit a fakeClient(world)", for the web, the phone and the desktop)
// and SPEC.md 16.3: a page is drawn in a browser, or an emulator, with the fake client. Node's own modules aren't there.
// What packages/protocol itself brings along is F02's, and isn't counted.
import { join } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { HERE } from '../built.ts';

const WORLD = join(HERE, 'packages/testkit/world');

const nodeImportsOf = async (entry: string): Promise<string[]> => {
  const found = new Set<string>();
  await build({
    root: HERE,
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, rollupOptions: { input: join(WORLD, entry) } },
    plugins: [
      {
        name: 'node-imports',
        enforce: 'pre',
        resolveId(source, importer) {
          if (!source.startsWith('node:')) return null;
          if (importer?.startsWith(WORLD)) found.add(`${importer.slice(WORLD.length + 1)}: ${source}`);
          return { id: source, external: true };
        },
      },
    ],
  });
  return [...found].sort();
};

describe('the sample workspace in a browser', () => {
  it.each(['make-world.ts', 'query/index.ts'])('%s needs nothing that only Node has', async (entry) => {
    expect(await nodeImportsOf(entry)).toEqual([]);
  });
});
