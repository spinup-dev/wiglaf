// What F08 builds, as its tests read it.
//
// packages/ui-mobile is the phone kit's front door. It exports every part named in design/parts.json for the phone,
// with the same names as the web kit, and no part that is only on the web.
//
// F24 and F25 build packages/ui-mobile/controls and packages/ui-mobile/surfaces. F08 builds packages/ui-mobile's own
// five parts (Composer, Said, ApprovalFrame, LiveHead, LivePart) and the front door and drawings that join the whole
// kit together. The phone code is React Native, so these tests examine exports and source; the picture and movement
// checks that render it live in F18 on an Android emulator.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { parseSync } from 'vite';

export const HERE = join(import.meta.dirname, '../../..');
export const MOBILE = 'packages/ui-mobile';

export type Part = {
  name: string;
  what: string;
  on: string[];
  states: string[];
  sizes: Record<string, number[] | string>;
  props: Record<string, string>;
  instead?: string;
  builtBy: Record<string, string>;
};

export const parts = (): Part[] =>
  (JSON.parse(readFileSync(join(HERE, 'design/parts.json'), 'utf8')) as { parts: Part[] }).parts;

export const radii = (): string[] =>
  Object.keys(
    (JSON.parse(readFileSync(join(HERE, 'design/tokens.json'), 'utf8')) as { radius: Record<string, number> }).radius,
  );

/** The phone kit is not there until F08 writes its front door. Every test calls this first. */
export const requireBuilt = (): void => {
  if (!existsSync(join(HERE, MOBILE, 'index.ts'))) {
    throw new Error(`not built: F08. There is no ${MOBILE}/index.ts`);
  }
};

/** Files under a repo folder, by paths from the repo root. */
export const filesUnder = (folder: string, keep: (path: string) => boolean): string[] => {
  const at = join(HERE, folder);
  if (!existsSync(at)) return [];
  return readdirSync(at).flatMap((name) => {
    const relative = `${folder}/${name}`;
    const full = join(HERE, relative);
    if (statSync(full).isDirectory()) return filesUnder(relative, keep);
    return keep(relative) ? [relative] : [];
  });
};

/** Source with comments blanked, so a commented-out export or animation doesn't count. */
export const withoutComments = (path: string, text: string): string =>
  parseSync(path, text).comments.reduce(
    (left, { start, end }) => left.slice(0, start) + left.slice(start, end).replace(/[^\n]/g, ' ') + left.slice(end),
    text,
  );

const SPECIFIERS = /export\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
const LOCAL_SPECIFIERS = /export\s+(?:type\s+)?\{([^}]*)\}(?!\s*from)/g;
const DECLARATIONS = /export\s+(?:async\s+)?(?:function|const|let|var|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/g;
const STARS = /export\s+\*\s+from\s+['"]([^'"]+)['"]/g;
const STAR_AS = /export\s+\*\s+as\s+([A-Za-z0-9_$]+)\s+from\s+['"]([^'"]+)['"]/g;

const namesIn = (list: string): string[] =>
  list
    .split(',')
    .map((piece) => piece.trim().replace(/^type\s+/, ''))
    .filter(Boolean)
    .flatMap((piece) => {
      const parts = piece.split(/\s+as\s+/);
      const name = (parts[1] ?? parts[0] ?? '').trim();
      return name && name !== 'default' ? [name] : [];
    });

const resolveLocal = (from: string, specifier: string): string | undefined => {
  if (!specifier.startsWith('.')) return undefined;
  const base = normalize(join(dirname(from), specifier));
  const ways = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
  return ways.find((path) => existsSync(join(HERE, path)));
};

const addMatches = (source: string, pattern: RegExp, own: Set<string>): void => {
  const found = [...source.matchAll(pattern)].flatMap((match) => namesIn(match[1] ?? ''));
  for (const name of found) own.add(name);
};

const addNamedExports = (source: string, own: Set<string>): void => {
  for (const pattern of [SPECIFIERS, LOCAL_SPECIFIERS, DECLARATIONS, STAR_AS]) addMatches(source, pattern, own);
};

/** Every name a TS or TSX front door exports, following export * into local files. */
export const namesOf = (path: string, seen = new Set<string>()): string[] => {
  if (seen.has(path) || !existsSync(join(HERE, path))) return [];
  seen.add(path);
  const source = withoutComments(path, readFileSync(join(HERE, path), 'utf8'));
  const own = new Set<string>();
  addNamedExports(source, own);
  for (const match of source.matchAll(STARS)) {
    const next = resolveLocal(path, match[1] ?? '');
    if (next) for (const name of namesOf(next, seen)) own.add(name);
  }
  return [...own];
};
