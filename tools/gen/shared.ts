import { packages } from '../repo/packages.ts';
import { files, read, readJson } from '../repo/run.ts';
import type { Made } from './made.ts';

type Manifest = { name: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
const sorted = (o: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Tests may use every package of ours, and nobody has to add a line for it. */
export const testPackage = (): Made => {
  const manifest = readJson<Manifest>('tests/package.json');
  const others = Object.entries(manifest.dependencies ?? {}).filter(([name]) => !name.startsWith('@app/'));
  const ours = packages().map((folder) => [`@app/${folder.split('/').at(-1)}`, 'workspace:*'] as const);
  return {
    'tests/package.json': `${JSON.stringify({ ...manifest, dependencies: sorted(Object.fromEntries([...others, ...ours])) }, null, 2)}\n`,
  };
};

/** Every folder with a Cargo.toml belongs to the one workspace. */
export const crateMembers = (): Made => {
  const members = files(/.\/Cargo\.toml$/).map((path) => path.slice(0, -'/Cargo.toml'.length));
  const list = members.length ? `[\n${members.map((m) => `  "${m}",`).join('\n')}\n]` : '[]';
  return { 'Cargo.toml': read('Cargo.toml').replace(/^members = \[[^\]]*\]/m, `members = ${list}`) };
};

type Setting = { name: string; what: string; example?: string; from?: 'You' | 'Made' };
const MARK = '# ---- Settings of packages. Made by pnpm gen from each settings.json';
/** deploy/.env.example is written by hand down to the mark. Under it stands what packages add. */
export const settings = (): Made => {
  const byHand = (read('deploy/.env.example').split(`\n${MARK}`)[0] ?? '').trimEnd();
  const has = new Set([...byHand.matchAll(/^#? ?([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
  const added = files(/(^|\/)settings\.json$/)
    .filter((path) => /^(packages|services|apps)\//.test(path))
    .flatMap((path) =>
      readJson<Setting[]>(path)
        .filter((s) => !has.has(s.name))
        .map((s) => `${s.name}=${s.example ?? ''}  # ${s.from ? `${s.from}. ` : ''}${s.what}`),
    );
  return { 'deploy/.env.example': added.length ? `${byHand}\n\n${MARK}\n${added.join('\n')}\n` : `${byHand}\n` };
};

/** What was copied from where, for the whole repo. */
export const upstream = (): Made => {
  const notes = files(/.\/UPSTREAM\.md$/);
  const body = notes
    .map(
      (path) =>
        `## ${path.slice(0, -'/UPSTREAM.md'.length)}\n\n${read(path)
          .replace(/^#+ .*\n+/, '')
          .trim()}\n`,
    )
    .join('\n');
  return {
    'UPSTREAM.md': `# Copied code\n\nMade by pnpm gen from each package's own UPSTREAM.md.\n\n${body || 'Nothing has been copied yet.\n'}`,
  };
};
