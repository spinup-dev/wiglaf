export type Files = Record<string, string>;
export type WordFile = {
  path: string;
  folder: string;
  language: string;
  raw: string;
  entries: Record<string, string>;
};
export type WordGroup = { folder: string; byLanguage: Map<string, WordFile> };

const WORD_PATH = /^(.*)\/words\/([^/]+)\.json$/;
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

const flatten = (value: unknown, before: string, out: Record<string, string>): void => {
  if (typeof value === 'string') {
    out[before] = value;
    return;
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return;
  for (const [key, child] of Object.entries(value)) {
    flatten(child, before === '' ? key : `${before}.${key}`, out);
  }
};

export const readWordFile = (path: string, raw: string): WordFile | undefined => {
  const match = WORD_PATH.exec(path);
  if (!match) return undefined;
  const entries: Record<string, string> = {};
  try {
    flatten(JSON.parse(raw) as unknown, '', entries);
  } catch {
    return { path, folder: match[1] ?? '', language: match[2] ?? '', raw, entries };
  }
  return { path, folder: match[1] ?? '', language: match[2] ?? '', raw, entries };
};

export const wordGroups = (files: Files): WordGroup[] => {
  const groups = new Map<string, Map<string, WordFile>>();
  for (const [path, raw] of Object.entries(files)) {
    const parsed = readWordFile(path, raw);
    if (!parsed) continue;
    const byLanguage = groups.get(parsed.folder) ?? new Map<string, WordFile>();
    byLanguage.set(parsed.language, parsed);
    groups.set(parsed.folder, byLanguage);
  }
  return [...groups.entries()].map(([folder, byLanguage]) => ({ folder, byLanguage }));
};

export const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const lineOfEntry = (file: WordFile, entryPath: string): number => {
  const lines = file.raw.split('\n');
  const last = entryPath.split('.').at(-1) ?? entryPath;
  const exact = new RegExp(`"${escapeRegExp(last)}"\\s*:`);
  const found = lines.findIndex((line) => exact.test(line));
  if (found >= 0) return found + 1;
  const firstKey = lines.findIndex((line) => /"\s*:/.test(line) || /"[^"]+"\s*:/.test(line));
  if (firstKey >= 0) return firstKey + 1;
  const content = lines.findIndex((line) => line.trim().length > 0);
  return content >= 0 ? content + 1 : 1;
};

export const isPluralPath = (path: string): boolean => PLURAL_SUFFIX.test(path);

export const baseOfPluralPath = (path: string): string => path.replace(PLURAL_SUFFIX, '');

export const pluralBases = (entries: Record<string, string>): string[] => {
  const found = new Set<string>();
  for (const [path, value] of Object.entries(entries)) {
    if (isPluralPath(path)) found.add(baseOfPluralPath(path));
    else if (/\{\{\s*-?\s*count\b/.test(value)) found.add(path);
  }
  return [...found];
};
