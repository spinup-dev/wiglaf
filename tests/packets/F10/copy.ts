// A small copy of this repo with packages/i18n in it and word files of a few made-up packages. The real pnpm gen runs in it.
// So a test decides which entries there are, and sees what the next package will see: it adds its word files, and nothing else.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, json, Repo } from '../F01/help.ts';
import type { Files } from '../F05/built.ts';
import { type Rules, rulesOf, type Words, wordsOf } from './built.ts';

/** The folder of a package, and what each of its word files holds: { 'packages/blocks/badges': { en: {...}, hi: {...} } } */
export type WordFiles = Record<string, Record<string, unknown>>;
export type Copy = { repo: Repo; words: () => Promise<Words>; rules: () => Promise<Rules> };

const I18N = 'packages/i18n';
const LIST = /(export const LANGUAGES = \[)[^\]]*(\])/;

const packageWith = (folder: string, words: Record<string, unknown>): Files => ({
  [`${folder}/package.json`]: json({ name: `@app/${folder.split('/').at(-1)}`, private: true, type: 'module' }),
  [`${folder}/index.ts`]: 'export const sample = 1;\n',
  ...Object.fromEntries(
    Object.entries(words).map(([language, body]) => [`${folder}/words/${language}.json`, json(body)]),
  ),
});

/** A package of ours and those of ours it needs. Each link to one of them leads into the copy, never back to the repo. */
const takePackage = (repo: Repo, folder: string, done = new Set<string>()): void => {
  if (done.has(folder)) return;
  done.add(folder);
  repo.take(folder);
  const links = join(folder, 'node_modules/@app');
  if (!existsSync(join(HERE, links))) return;
  for (const name of readdirSync(join(HERE, links))) {
    const other = `packages/${name}`;
    takePackage(repo, other, done);
    repo.remove(`${links}/${name}`).link(`${links}/${name}`, join(repo.root, other));
  }
};

/** Writes LANGUAGES anew in contracts/, and in the copy of it that packages/protocol holds. That's the one line a new language takes. */
const speak = (repo: Repo, languages: readonly string[]): void => {
  for (const path of repo.git('ls-files', '-co', '--exclude-standard').split('\n')) {
    if (!path.endsWith('ids.ts') || !LIST.test(repo.read(path))) continue;
    const list = languages.map((language) => `'${language}'`).join(', ');
    repo.write({ [path]: repo.read(path).replace(LIST, (_, before: string, after: string) => before + list + after) });
  }
};

export const copyWith = (wordFiles: WordFiles, languages?: readonly string[]): Copy => {
  if (!existsSync(join(HERE, I18N, 'index.ts'))) throw new Error(`not built: F10. There is no ${I18N}/index.ts`);
  const repo = new Repo({ '.gitignore': 'node_modules\ntarget/\n' });
  repo.take('package.json', 'Cargo.toml', 'tests/package.json', 'deploy/.env.example', 'tools', 'contracts/protocol');
  const plans = readdirSync(join(HERE, 'design')).filter((name) => name.endsWith('.json'));
  repo.take(...plans.map((name) => `design/${name}`)).link('node_modules', join(HERE, 'node_modules'));
  takePackage(repo, I18N);
  for (const [folder, words] of Object.entries(wordFiles)) repo.write(packageWith(folder, words));
  if (languages) speak(repo, languages);
  const made = repo.program(process.execPath, 'tools/gen/main.ts');
  if (!made.ok) throw new Error(`pnpm gen stopped: ${made.out}`);
  return { repo, words: () => wordsOf(repo.root), rules: () => rulesOf(repo.root) };
};
/** Made once for a file of tests, when the first one asks. Each test that needs it hears why it isn't there. */
export const once = <T>(make: () => T): (() => T) => {
  let made: { it: T } | undefined;
  return () => {
    made ??= { it: make() };
    return made.it;
  };
};
