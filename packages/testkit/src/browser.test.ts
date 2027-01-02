// Pages of the web draw with this package, so nothing that its front door reaches may be a part of Node.
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { build, type Plugin } from 'vite';
import { expect, test } from 'vitest';

const ENTRY = '\0entry';
const DOOR = join(import.meta.dirname, 'index.ts');

/** Vite puts an empty module in the place of a part of Node and says nothing, so this looks before it does. */
const watchNode = (asked: string[]): Plugin => ({
  name: 'watch-node',
  enforce: 'pre',
  resolveId: (wanted, from = '') => {
    if (isBuiltin(wanted)) asked.push(`${from} imports ${wanted}`);
    return wanted === 'entry' ? ENTRY : null;
  },
  load: (id) =>
    id === ENTRY
      ? `import { fakeClient } from '${DOOR}'; import { makeLanternWorld } from '${join(import.meta.dirname, '../world/index.ts')}';
         export const ask = async () => JSON.stringify(await fakeClient(makeLanternWorld()).read('tasks.list', { show: 'now' }));`
      : null,
});

test('the fake client opens and answers where there is no Node', async () => {
  const asked: string[] = [];
  const made = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [watchNode(asked)],
    build: { write: false, minify: false, lib: { entry: 'entry', formats: ['iife'], name: 'page' } },
  });
  expect(asked).toEqual([]);
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite made no bundle');
  const page = createContext({ TextEncoder, TextDecoder, structuredClone, URL, crypto, Request, Response, TransformStream });
  const answer: unknown = await runInContext(`${first.output[0].code}\n;page.ask()`, page);
  expect(JSON.parse(String(answer))).toMatchObject({ kind: 'done', output: { rows: expect.any(Array) } });
  expect(runInContext('[typeof process, typeof Buffer, typeof require].join()', page)).toBe('undefined,undefined,undefined');
}, 60_000);
