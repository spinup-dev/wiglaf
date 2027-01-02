import { LANGUAGES } from '../../../contracts/protocol/ids.ts';
import { pluralCategories } from '../domain/format.ts';
import {
  baseOfPluralPath,
  type Files,
  hasCountPlace,
  isPluralPath,
  lineOfEntry,
  pluralBases,
  type WordFile,
  wordGroups,
} from './word-files.ts';

const MONEY_BEFORE_PLACE = /[₹$€£¥]\s*\{\{/;

const missingFileFaults = (folder: string, group: Map<string, WordFile>): string[] =>
  LANGUAGES.filter((language) => !group.has(language)).map(
    (language) => `${folder}/words/${language}.json:1 missing word file for ${language}`,
  );

const entriesUnion = (files: WordFile[]): string[] => {
  const keys = new Set<string>();
  for (const file of files) for (const key of Object.keys(file.entries)) keys.add(key);
  return [...keys];
};

const findLine = (file: WordFile, candidates: string[]): number => {
  for (const key of candidates) {
    if (Object.hasOwn(file.entries, key) || file.raw.includes(`"${key.split('.').at(-1)}"`)) {
      return lineOfEntry(file, key);
    }
  }
  const first = Object.keys(file.entries)[0];
  return first === undefined ? 1 : lineOfEntry(file, first);
};

const pluralFault = (file: WordFile, base: string, required: readonly string[]): string | undefined => {
  const missing = required.filter(
    (category) => `${base}_${category}` === base || !Object.hasOwn(file.entries, `${base}_${category}`),
  );
  const hasForms = Object.keys(file.entries).some((path) => path.startsWith(`${base}_`) && isPluralPath(path));
  const plain = Object.hasOwn(file.entries, base) ? file.entries[base] : undefined;
  if (hasForms && missing.length === 0) return undefined;
  if (!hasForms && (plain === undefined || !hasCountPlace(plain)) && missing.length === 0) return undefined;
  const candidates = Object.keys(file.entries).filter(
    (path) => path === base || (path.startsWith(`${base}_`) && isPluralPath(path)),
  );
  const line = findLine(file, candidates.length ? candidates : [base]);
  const detail = hasForms ? `lacks ${missing.join(', ')}` : 'has no plural forms';
  return `${file.path}:${line} ${base} ${detail}`;
};

const pluralFaults = (folderFiles: WordFile[], allBases: readonly string[]): string[] =>
  folderFiles.flatMap((file) => {
    const required = pluralCategories(file.language);
    return allBases.flatMap((base) => {
      const fault = pluralFault(file, base, required);
      return fault ? [fault] : [];
    });
  });

const moneyFaults = (file: WordFile): string[] =>
  Object.entries(file.entries).flatMap(([path, value]) =>
    MONEY_BEFORE_PLACE.test(value)
      ? [`${file.path}:${lineOfEntry(file, path)} ${path} writes a money sign before its place`]
      : [],
  );

const missingEntryFaults = (file: WordFile, union: string[], pluralBaseSet: ReadonlySet<string>): string[] =>
  union
    .filter(
      (key) => !(isPluralPath(key) && pluralBaseSet.has(baseOfPluralPath(key))) && !Object.hasOwn(file.entries, key),
    )
    .map((key) => `${file.path}:${lineOfEntry(file, key)} ${key} is missing`);

const parseFaults = (byLanguage: Map<string, WordFile>): string[] =>
  [...byLanguage.values()].flatMap((file) => (file.parseError ? [`${file.path}:1 ${file.parseError}`] : []));

const folderFaults = (folder: string, byLanguage: Map<string, WordFile>): string[] => {
  const present = LANGUAGES.flatMap((language) => {
    const file = byLanguage.get(language);
    return file && !file.parseError ? [file] : [];
  });
  const union = entriesUnion(present);
  const allBases = [...new Set(present.flatMap((file) => pluralBases(file.entries)))];
  const pluralBaseSet = new Set(allBases);
  return [
    ...parseFaults(byLanguage),
    ...missingFileFaults(folder, byLanguage),
    ...present.flatMap((file) => missingEntryFaults(file, union, pluralBaseSet)),
    ...pluralFaults(present, allBases),
    ...present.flatMap((file) => moneyFaults(file)),
  ];
};

export const wordFileSentenceFaults = (files: Files): string[] =>
  wordGroups(files).flatMap(({ folder, byLanguage }) => folderFaults(folder, byLanguage));
