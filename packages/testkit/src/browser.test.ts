// Pages of the web draw with this package, so nothing that its front door reaches may be a part of Node.
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { build, type Plugin } from 'vite';
import { beforeEach, expect, test, vi } from 'vitest';
import { makeLanternWorld } from '../world/index.ts';

/** `vite build` sets NODE_ENV and leaves it. A stub is put back, so the next file finds it as it was. */
beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
});

/** Vite puts an empty module in the place of a part of Node and says nothing, so this looks before it does. */
const watchNode = (asked: string[]): Plugin => ({
  name: 'watch-node',
  enforce: 'pre',
  resolveId: (wanted, from = '') => {
    if (isBuiltin(wanted)) asked.push(`${from} imports ${wanted}`);
    return null;
  },
});
/** All that the front door reaches, as a browser gets it, and each part of Node that it asked for. */
const bundle = async (others: Plugin[] = []): Promise<{ code: string; asked: string[] }> => {
  const asked: string[] = [];
  const lib = { entry: join(import.meta.dirname, 'index.ts'), formats: ['iife' as const], name: 'kit' };
  const made = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [watchNode(asked), ...others],
    build: { write: false, minify: false, lib },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite made no bundle');
  return { code: first.output[0].code, asked };
};

test('the front door opens where there is no Node, and the fake client answers', async () => {
  const { code, asked } = await bundle();
  expect(asked).toEqual([]);
  const page = createContext({ TextEncoder, TextDecoder, structuredClone, URL, crypto, Request, Response });
  const ask = `kit.fakeClient(${JSON.stringify(makeLanternWorld())}).read('tasks.list', { show: 'now' })`;
  const answer: unknown = await runInContext(`${code}\n;${ask}.then(JSON.stringify)`, page);
  expect(JSON.parse(String(answer))).toMatchObject({ kind: 'done', output: { rows: expect.any(Array) } });
  const here = runInContext('[typeof process, typeof Buffer, typeof require].join()', page);
  expect(here).toBe('undefined,undefined,undefined');
}, 60_000);

test('would notice a part of Node', async () => {
  const planted: Plugin = {
    name: 'planted',
    transform: (code, id) => (id.endsWith('testkit/src/core.ts') ? `import 'node:path';\n${code}` : null),
  };
  expect((await bundle([planted])).asked).toEqual([expect.stringContaining('core.ts imports node:path')]);
}, 60_000);
