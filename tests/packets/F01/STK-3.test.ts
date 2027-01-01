// STK-3: copied code keeps its licence text, and UPSTREAM.md names the commit.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { type Files, prints, Repo } from './help.ts';

const COMMIT = 'a1b2c3d4'.repeat(5);
const FOLDER = 'packages/files';
const COPIED = '// copied-from: https://github.com/example/files, src/watch.ts\nexport const watch = 1;\n';
const ENTRY = `# Where this comes from\n\nhttps://github.com/example/files at ${COMMIT}, MIT. Its src/ is our domain/.\n`;
const LICENCE =
  'MIT License\n\nCopyright (c) 2026 Example\n\nPermission is hereby granted, free of charge, to any person.\n';
const HONEST: Files = {
  [`${FOLDER}/domain/watch.ts`]: COPIED,
  [`${FOLDER}/UPSTREAM.md`]: ENTRY,
  [`${FOLDER}/LICENSE`]: LICENCE,
  'packages/memory/index.ts': 'export const ours = 1;\n',
};

const repoWith = (files: Files): Repo => new Repo(files).take('build/rules/licences.json').fake('pnpm', prints({}));
const without = (path: string): Files =>
  Object.fromEntries(Object.entries(HONEST).filter(([p]) => p !== `${FOLDER}/${path}`));
const expectNamed = (files: Files, words: RegExp): void => {
  const said = repoWith(files).tool('licences');
  expect(said.out).toMatch(/^NO\n/);
  expect(said.out).toMatch(words);
  expect(said.ok).toBe(false);
};

describe('STK-3', () => {
  it('passes when the copied folder has its entry, its commit and its licence', () => {
    const said = repoWith(HONEST).tool('licences');
    expect(said.out).toBe('Every licence is allowed.\n');
    expect(said.ok).toBe(true);
  });
  it('finds a copied folder with no UPSTREAM.md', () => {
    expectNamed(without('UPSTREAM.md'), /packages\/files\/domain\/watch\.ts.*UPSTREAM\.md/);
  });
  it("isn't content with the UPSTREAM.md of another package", () => {
    const files = { ...HONEST, 'packages/memory/index.ts': COPIED };
    expectNamed(files, /packages\/memory\/index\.ts/);
  });
  it.each([
    ['no commit', ENTRY.replace(` at ${COMMIT}`, '')],
    ['only the start of a commit', ENTRY.replace(COMMIT, COMMIT.slice(0, 12))],
    ['the name of a branch', ENTRY.replace(COMMIT, 'main')],
  ])('finds an UPSTREAM.md with %s', (_, entry) => {
    expectNamed({ ...HONEST, [`${FOLDER}/UPSTREAM.md`]: entry }, /packages\/files\/UPSTREAM\.md.*commit/);
  });
  it('finds a copied folder with no licence file', () => {
    expectNamed(without('LICENSE'), /packages\/files\/.*licence/);
  });
  it('finds a licence file with no text in it', () => {
    expectNamed({ ...HONEST, [`${FOLDER}/LICENSE`]: '\n' }, /packages\/files\/.*licence/i);
  });
  it.each([
    ['tsx', COPIED],
    ['rs', COPIED],
    ['css', '/* copied-from: https://github.com/example/files */\n'],
    ['mjs', COPIED],
    ['sql', '-- copied-from: https://github.com/example/files\n'],
  ])('sees the mark in a .%s file', (ending, body) => {
    expectNamed({ [`packages/lost/part.${ending}`]: body }, new RegExp(`packages/lost/part\\.${ending}`));
  });
});
