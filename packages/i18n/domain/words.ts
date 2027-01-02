import type { Line } from '../../../contracts/protocol/ids.ts';
import { pluralCategories, pluralCategory, safeLocale } from './format.ts';

export type WordsTable = Readonly<Record<string, Readonly<Record<string, string>>>>;
export type Values = NonNullable<Exclude<Line, string>['with']>;
export type Value = Values[string];
export type Found = { text: string; source: string };

const FALLBACK = 'en';

const at = (table: WordsTable, language: string, key: string): string | undefined => {
  if (!Object.hasOwn(table, language)) return undefined;
  const bucket = table[language];
  return bucket && Object.hasOwn(bucket, key) ? bucket[key] : undefined;
};

const languageCandidates = (language: string): string[] => {
  const seen = new Set<string>();
  const add = (tag: string): void => {
    if (tag && !seen.has(tag)) seen.add(tag);
  };
  add(language);
  const canonical = safeLocale(language);
  add(canonical);
  const parts = canonical.split('-');
  for (let len = parts.length - 1; len >= 1; len--) {
    add(parts.slice(0, len).join('-'));
  }
  return [...seen];
};

const pluralKey = (language: string, base: string, count: number): string =>
  `${base}_${pluralCategory(language, count)}`;

const hasForms = (table: WordsTable, language: string, base: string): boolean =>
  pluralCategories(language).some((category) => at(table, language, `${base}_${category}`) !== undefined);

const resolvePlural = (table: WordsTable, language: string, name: string, count: number): Found | undefined => {
  for (const candidate of languageCandidates(language)) {
    if (!hasForms(table, candidate, name)) continue;
    const own = at(table, candidate, pluralKey(candidate, name, count));
    if (own !== undefined) return { text: own, source: candidate };
  }
  const fallback = at(table, FALLBACK, pluralKey(FALLBACK, name, count));
  return fallback === undefined ? undefined : { text: fallback, source: FALLBACK };
};

export const resolveEntry = (table: WordsTable, language: string, name: string, count?: number): Found | undefined => {
  if (count !== undefined) {
    const plural = resolvePlural(table, language, name, count);
    if (plural !== undefined) return plural;
  }
  for (const candidate of languageCandidates(language)) {
    const own = at(table, candidate, name);
    if (own !== undefined) return { text: own, source: candidate };
  }
  const english = at(table, FALLBACK, name);
  return english === undefined ? undefined : { text: english, source: FALLBACK };
};

const PLACE = /\{\{\s*(-?\s*[\w.-]+)\s*(?:,\s*([\w.-]+))?\s*\}\}/g;

export const interpolate = (
  template: string,
  values: Readonly<Record<string, Value | string>>,
  render: (name: string, value: Value | string, modifier?: string) => string,
): string =>
  template.replace(PLACE, (_, rawName: string, modifier?: string) => {
    const name = rawName.replace(/^-\s*/, '').trim();
    if (!Object.hasOwn(values, name)) return '';
    const value = values[name];
    return value === undefined ? '' : render(name, value, modifier);
  });
