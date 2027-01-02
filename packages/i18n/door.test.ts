// Apps load index.ts in a browser and on the phone, where Node isn't. So it's bundled here as an app would, and run with nothing but JavaScript around it.
import { isBuiltin } from 'node:module';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import type { say, sayError } from './index.ts';

type Door = { say: typeof say; sayError: typeof sayError };
type Bundle = { code: string; files: string[]; ofNode: string[] };

const HERE = import.meta.dirname;
const MEERA = { language: 'hi', timeZone: 'Asia/Kolkata' };
const DANA = { language: 'en', timeZone: 'America/New_York' };

const bundle = async (entry: string): Promise<Bundle> => {
  const ofNode: string[] = [];
  const files: string[] = [];
  const watch = {
    name: 'what-it-reaches',
    enforce: 'pre' as const,
    resolveId: (source: string, from?: string): undefined => {
      if (isBuiltin(source)) ofNode.push(`${from} imports ${source}`);
    },
    moduleParsed: ({ id }: { id: string }): void => {
      files.push(id.replace(`${HERE}/`, ''));
    },
  };
  const made = await build({
    root: HERE,
    configFile: false,
    logLevel: 'silent',
    plugins: [watch],
    build: { write: false, minify: false, lib: { entry: join(HERE, entry), name: 'door', formats: ['iife'] } },
  });
  const [first] = Array.isArray(made) ? made : [made];
  if (!first || !('output' in first)) throw new Error('Vite gave no bundle');
  return { code: first.output[0].code, files, ofNode };
};

describe('index.ts, as an app loads it', () => {
  let app: Bundle;
  beforeAll(async () => {
    app = await bundle('index.ts');
  });

  it('reaches no module of Node', () => {
    expect(app.ofNode).toEqual([]);
  });

  it('leaves out what only pnpm gen and the gate run', () => {
    expect(app.files).toContain('generated/words.ts');
    expect(app.files.filter((path) => /^(rules\/|gen\.ts)/.test(path))).toEqual([]);
  });

  it('says its words in each language with nothing of Node around it', () => {
    const door = runInNewContext(`${app.code};door`) as Door;
    expect(door.sayError({ code: 'NOT_FOUND', detail: '' }, DANA)).toBe("We couldn't find that.");
    expect(door.sayError({ code: 'NOT_FOUND', detail: '' }, MEERA)).toBe('हमें यह नहीं मिला।');
    expect(door.say({ say: 'i18n.error.EXPIRED' }, DANA)).toBe('This is no longer valid.');
  });
});

it('sees a module of Node when a file reaches one', async () => {
  expect((await bundle('gen.ts')).ofNode).toContainEqual(expect.stringMatching(/gen\.ts imports node:fs$/));
});
