// Every screen imports this package, in a browser and on the phone. So nothing that the front door reaches, in here or in another package,
// may be a part of Node.
import { createHash } from 'node:crypto';
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { build, type Plugin } from 'vite';
import { beforeAll, expect, it } from 'vitest';
import { canonicalize } from './canonicalize.ts';

const DOOR = join(import.meta.dirname, 'index.ts');

/** Vite puts an empty module in the place of a part of Node and says nothing, so this looks before it does. */
const watchNode = (found: string[]): Plugin => ({
  name: 'watch-node',
  enforce: 'pre',
  resolveId: (wanted, from) => {
    if (isBuiltin(wanted)) found.push(`${from} imports ${wanted}`);
    return null;
  },
});

/** One file with all that the entry reaches, as a browser gets it, and each part of Node it asked for. */
const bundle = async (entry: string, others: Plugin[] = []): Promise<{ code: string; asked: string[] }> => {
  const asked: string[] = [];
  const made = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [watchNode(asked), ...others],
    build: { write: false, minify: false, lib: { entry, formats: ['iife'], name: 'door' } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite made no bundle');
  return { code: first.output[0].code, asked };
};

let door: Awaited<ReturnType<typeof bundle>>;
beforeAll(async () => {
  door = await bundle(DOOR);
}, 60_000);

it('reaches no part of Node from the front door', () => {
  expect(door.asked).toEqual([]);
});

it('opens and hashes where there is no process, Buffer or require', () => {
  const args = { body: 'नमस्ते किरण, 120 बैज 😀' };
  const call = `${door.code}\n;[door.argsHash('mail.send', '1', ${JSON.stringify(args)}), typeof process, typeof Buffer, typeof require].join()`;
  const own = createHash('sha256')
    .update(canonicalize(['mail.send', '1', args]))
    .digest('hex');
  expect(runInContext(call, createContext({ TextEncoder }))).toBe(`${own},undefined,undefined,undefined`);
});

it.each([
  ['node:crypto', 'src/ids.ts'],
  ['fs', 'lib/canonicalize.js'],
])('would notice %s in %s', async (wanted, file) => {
  const planted: Plugin = {
    name: 'planted',
    transform: (code, id) => (id.endsWith(file) ? `import * as part from '${wanted}';\n${code}\nvoid part;` : null),
  };
  expect((await bundle(DOOR, [planted])).asked).toEqual([expect.stringContaining(`${file} imports ${wanted}`)]);
}, 60_000);
