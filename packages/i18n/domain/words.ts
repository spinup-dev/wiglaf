import type { Line } from '../../../contracts/protocol/ids.ts';
import { pluralCategories } from './format.ts';

export type WordsTable = Readonly<Record<string, Readonly<Record<string, string>>>>;
export type Values = NonNullable<Exclude<Line, string>['with']>;
export type Value = Values[string];
export type Found = { text: string; source: string };

const FALLBACK = 'en';
const at = (table: WordsTable, language: string, key: string): string | undefined => table[language]?.[key];

const pluralKey = (language: string, base: string, count: number): string =>
  `${base}_${new Intl.PluralRules(language).select(count)}`;

const hasForms = (table: WordsTable, language: string, base: string): boolean =>
  pluralCategories(language).some((category) => at(table, language, `${base}_${category}`) !== undefined);

const resolvePlural = (table: WordsTable, language: string, name: string, count: number): Found | undefined => {
  if (hasForms(table, language, name)) {
    const own = at(table, language, pluralKey(language, name, count));
    if (own !== undefined) return { text: own, source: language };
  }
  const fallback = at(table, FALLBACK, pluralKey(FALLBACK, name, count));
  return fallback === undefined ? undefined : { text: fallback, source: FALLBACK };
};

export const resolveEntry = (table: WordsTable, language: string, name: string, count?: number): Found | undefined => {
  if (count !== undefined) {
    const plural = resolvePlural(table, language, name, count);
    if (plural !== undefined) return plural;
  }
  const own = at(table, language, name);
  if (own !== undefined) return { text: own, source: language };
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
    const value = values[name];
    return value === undefined ? '' : render(name, value, modifier);
  });
