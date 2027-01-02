// SUITE-block-sign-in: the suite "Blocks" of contracts/suites.md, all 8 cases, which F17 writes once for every block. So nothing
// of it is written again here: it runs on this block's manifest as soon as both are there.
import { expect, it } from 'vitest';
import { loadSuites } from '../F17/built.ts';
import { loadManifest } from './built.ts';

const manifest = await loadManifest().catch((error: Error) => error);

it('is the block of the three pages before anyone is in, and brings nothing else', () => {
  if (manifest instanceof Error) throw manifest;
  const { id, pages, bar, settings, items, commands } = manifest;
  expect(id).toBe('sign-in');
  expect([...pages].sort((a, b) => a.path.localeCompare(b.path))).toEqual([
    { path: '/join/:token', size: 'full' },
    { path: '/sign-in', size: 'full' },
    { path: '/sign-up', size: 'full' },
  ]);
  // Before a workspace is open nothing can be a command (client.ts), and there's no left bar and no Settings to be in.
  expect([bar, settings, items, commands]).toEqual([undefined, undefined, [], []]);
});

if (!(manifest instanceof Error)) (await loadSuites()).blockSuite(manifest);
