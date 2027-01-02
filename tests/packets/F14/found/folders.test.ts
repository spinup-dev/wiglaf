// What held: the lists follow the folders, whatever comes, goes or lies beside them.
import { expect, it, vi } from 'vitest';
import { collect, OUTPUT, render } from '../../../../packages/registry/gen.ts';
import { copyRepo, registryText, SAMPLES } from '../built.ts';

// Two disks may give the names of one folder in two orders. Each look at a folder here turns the order round.
const order = vi.hoisted(() => ({ turned: false, looks: 0 }));
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  const readdirSync = (...args: Parameters<typeof fs.readdirSync>) => {
    const names = fs.readdirSync(...args);
    if (order.turned) order.looks += names.length > 1 ? 1 : 0;
    return order.turned ? names.reverse() : names;
  };
  return { ...fs, readdirSync };
});

const GEN = 'tools/gen/main.ts';
const ROUTES = 'services/gateway/src/routes';
const CHANNELS = 'services/gateway/src/channels';
type Repo = ReturnType<typeof copyRepo>;
const gen = (repo: Repo, ...args: string[]) => repo.program(process.execPath, GEN, ...args);
const made = (repo: Repo): string => {
  const said = gen(repo);
  expect(said.ok, said.out).toBe(true);
  return registryText(repo.root);
};

it('lists a new channel, and a route that is one file, with no other edit', () => {
  const repo = copyRepo();
  repo.write({
    [`${CHANNELS}/probe-channel/index.ts`]: 'export {};\n',
    [`${CHANNELS}/core/index.ts`]: 'export {};\n',
    [`${ROUTES}/probe-speech.ts`]: 'export {};\n',
  });
  const text = made(repo);
  expect(text).toContain(`{ id: "probe-channel", path: "${CHANNELS}/probe-channel/index.ts" }`);
  expect(text).toContain(`{ id: "probe-speech", path: "${ROUTES}/probe-speech.ts" }`);
  expect(text).not.toContain('channels/core');
});

it('forgets what was removed or renamed, also a product, and --check says so before', () => {
  const channel = `${CHANNELS}/probe-channel/index.ts`;
  const repo = copyRepo().write({ ...SAMPLES, [channel]: 'export {};\n' });
  expect(made(repo)).toContain('probe-product');
  for (const path of [...Object.keys(SAMPLES), channel]) {
    const body = repo.read(path);
    repo.remove(path).write({ [path.replace('probe-', 'moved-')]: body.replaceAll('probe', 'moved') });
  }
  const old = gen(repo, '--check');
  expect(old.ok).toBe(false);
  expect(old.out).toContain(`${OUTPUT} is old`);
  const text = made(repo);
  expect(text).not.toContain('probe');
  for (const name of ['block', 'actor', 'route', 'channel', 'product']) expect(text).toContain(`"moved-${name}"`);
  expect(text).toContain('import { movedProduct } from "../../products/moved-product.ts";');
});

it.each([
  ['a line added by hand', (text: string) => `${text}// mine\n`],
  ['a product pointed at another list', (text: string) => text.replace('definition: sales', 'definition: assistant')],
  ['a last empty line gone', (text: string) => text.trimEnd()],
])('--check finds %s, and gen puts it right', (_, edit) => {
  const repo = copyRepo();
  const first = made(repo);
  expect(edit(first)).not.toBe(first);
  repo.write({ [OUTPUT]: edit(first) });
  const said = gen(repo, '--check');
  expect(said.ok).toBe(false);
  expect(said.out).toContain(`${OUTPUT} is old`);
  expect(made(repo)).toBe(first);
});

it('--check finds a list that was never made', () => {
  const repo = copyRepo();
  made(repo);
  const said = gen(repo.remove(OUTPUT), '--check');
  expect(said.out).toContain(`${OUTPUT} is old`);
  expect(said.ok).toBe(false);
});

it('gives the same bytes whatever order the disk names things in', () => {
  const names = ['b', 'a-b', 'a', 'ab', 'a1', 'a-1', 'z9', 'live-screens', 'live'];
  const repo = copyRepo();
  for (const name of names) {
    repo.write({
      [`packages/blocks/${name}/manifest.ts`]: '',
      [`services/actors/src/${name}/index.ts`]: '',
      [`${CHANNELS}/${name}/index.ts`]: '',
      [name.length % 2 ? `${ROUTES}/${name}.ts` : `${ROUTES}/${name}/index.ts`]: '',
      [`products/${name}.ts`]: '',
    });
  }
  const one = render(collect(repo.root));
  order.turned = true;
  const two = render(collect(repo.root));
  order.turned = false;
  expect(order.looks).toBeGreaterThan(4);
  expect(two).toBe(one);
  expect(collect(repo.root).blocks.map(({ id }) => id)).toEqual(names.toSorted());
});

it('passes over a folder without its marker, and what lies beside a product', () => {
  const repo = copyRepo();
  const first = made(repo);
  repo.write({
    'packages/blocks/begun/web/index.tsx': '',
    'packages/blocks/begun/README.md': '',
    'services/actors/src/begun/domain/turn.ts': '',
    'services/actors/src/compose/g1.ts': '',
    [`${CHANNELS}/begun/send.ts`]: '',
    [`${ROUTES}/begun/begun.test.ts`]: '',
    [`${ROUTES}/speech.test.ts`]: '',
    'products/sales.test.ts': '',
    'products/words/en.json': '{}',
    'products/README.md': '',
    'products/.sales.ts.swp': '',
  });
  expect(gen(repo, '--check').out).not.toContain(OUTPUT);
  expect(made(repo)).toBe(first);
});

it('stops at a route that is there twice, and leaves the old list whole', () => {
  const repo = copyRepo();
  const first = made(repo);
  repo.write({ [`${ROUTES}/uploads.ts`]: '', [`${ROUTES}/uploads/index.ts`]: '' });
  for (const args of [[], ['--check']]) {
    const said = gen(repo, ...args);
    expect(said.ok).toBe(false);
    expect(said.out).toContain('has both uploads.ts and uploads/index.ts. Keep one');
  }
  expect(registryText(repo.root)).toBe(first);
});
