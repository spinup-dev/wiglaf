// The package runs in a browser and on the phone. So its door is bundled as an app would do it, and a whole visit runs with nothing around it
// but what both of them have: no Node, no window, no fetch and no WebSocket. Whatever it needs comes in through createClient().
import { isBuiltin } from 'node:module';
import { createContext, runInContext } from 'node:vm';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { type Door, doorAt, PACKAGE, type PhoneDoor } from './built.ts';
import { settle, stage, textsOf, turn, watched } from './kit.ts';
import { MINUTE, SECOND } from './people.ts';

type Bundle = { code: string; files: string[]; ofNode: string[] };
const bundle = async (door: string): Promise<Bundle> => {
  const files: string[] = [];
  const ofNode: string[] = [];
  const watch = {
    name: 'what-it-reaches',
    enforce: 'pre' as const,
    resolveId: (source: string, from?: string): undefined => {
      if (isBuiltin(source)) ofNode.push(`${from} imports ${source}`);
    },
    moduleParsed: ({ id }: { id: string }): void => {
      files.push(id.replace(`${PACKAGE}/`, ''));
    },
  };
  const made = await build({
    root: PACKAGE,
    configFile: false,
    logLevel: 'silent',
    plugins: [watch],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, minify: false, lib: { entry: doorAt(door), name: 'door', formats: ['iife'] } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  return { code: first.output[0].code, files, ofNode };
};
/** What a browser and React Native both have. Each of the others has to come in through a need. */
const onBoth = () => ({
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  queueMicrotask,
  AbortController,
  AbortSignal,
  TextEncoder,
  TextDecoder,
  URL,
  URLSearchParams,
  Blob,
  console,
});
const run = <T>({ code }: Bundle): T => runInContext(`${code};door`, createContext(onBoth())) as T;

it('reaches no module of Node from any of its doors', async () => {
  const made = await Promise.all(['index.ts', 'web/index.ts', 'phone/index.ts'].map(bundle));
  expect(made.flatMap((door) => door.ofNode)).toEqual([]);
});

it('loads neither the browser nor the phone with index.ts', async () => {
  const { files } = await bundle('index.ts');
  expect(
    files.filter((path) => /^(web|phone)\/|node_modules\/(react-dom|react-native|expo[-a-z]*)\//.test(path)),
  ).toEqual([]);
});

it('opens, sends, goes without a line and signs out with nothing of a browser or of Node around it', async () => {
  const door = run<Door>(await bundle('index.ts'));
  const on = stage();
  const made = await door.createClient(on.needs());
  if (!made.ok) throw new Error(`createClient() said ${made.error.code}`);
  await on.clock.pass(SECOND);
  expect(made.value.connection().line).toBe('online');
  watched(made.value.send(turn('one')));
  await settle();
  await on.fly();
  watched(made.value.send(turn('two')));
  await on.clock.pass(MINUTE);
  await on.land();
  expect(textsOf(on.agent)).toEqual(['one', 'two']);
  await made.value.signOut();
  expect(on.server.openLines).toBe(0);
});

it('keeps things on the phone without a browser around it', async () => {
  const door = run<PhoneDoor>(await bundle('phone/index.ts'));
  expect(door.phoneStore).toEqual(expect.any(Function));
});

it('gives the client, its provider and the four hooks', async () => {
  const door = run<Record<string, unknown>>(await bundle('index.ts'));
  const names = ['createClient', 'ClientProvider', 'useRead', 'useCommand', 'useWire', 'useConnection'];
  expect(names.filter((name) => typeof door[name] !== 'function')).toEqual([]);
});
