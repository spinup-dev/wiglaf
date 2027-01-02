import { readFileSync } from 'node:fs';
import type { AppError } from '../../contracts/protocol/errors.ts';
import type { Line } from '../../contracts/protocol/ids.ts';
import { clockParts, dayPartOf, formatAmount, formatDay, formatNumber } from './domain/format.ts';
import { interpolate, resolveEntry, type Values, type WordsTable } from './domain/words.ts';

/** Who reads. The language is one of LANGUAGES, and the clock and dates follow timeZone. */
export type Reader = { language: string; timeZone: string };

let cached: WordsTable | undefined;
const table = (): WordsTable => {
  cached ??= JSON.parse(readFileSync(new URL('./generated/words.json', import.meta.url), 'utf8')) as WordsTable;
  return cached;
};

const templateFor = (words: WordsTable, language: string, key: string): string =>
  resolveEntry(words, language, key)?.text ?? '';

const formatHour = (at: number, reader: Reader, words: WordsTable): string => {
  if (!Number.isFinite(at)) return '';
  const { clock, period, hour } = clockParts(at, reader.language, reader.timeZone);
  const part = dayPartOf(hour);
  const template = templateFor(words, reader.language, `i18n.hour.${part}`) || '{{clock}} {{period}}';
  return interpolate(template, { clock, period }, (_, value) => (typeof value === 'string' ? value : ''));
};

const formatValue = (
  value: Values[string],
  modifier: string | undefined,
  reader: Reader,
  words: WordsTable,
): string => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatNumber(value, reader.language);
  if (value === null || typeof value !== 'object') return '';
  if ('at' in value && typeof value.at === 'number') {
    return modifier === 'day'
      ? formatDay(value.at, reader.language, reader.timeZone)
      : formatHour(value.at, reader, words);
  }
  if ('amount' in value && typeof value.amount === 'number' && typeof value.currency === 'string') {
    return formatAmount(value, reader.language);
  }
  return '';
};

const render = (template: string, values: Values, reader: Reader, words: WordsTable): string =>
  interpolate(template, values, (_, value, modifier) => formatValue(value, modifier, reader, words));

/** A line of our own in the words, clock and numbers of whoever reads it. A plain string stays as written. */
export const say = (line: Line, reader: Reader): string => {
  if (typeof line === 'string') return line;
  const words = table();
  const values = line.with ?? {};
  const count = typeof values.count === 'number' ? values.count : undefined;
  const found = resolveEntry(words, reader.language, line.say, count);
  if (found === undefined) return line.say;
  return render(found.text, values, reader, words);
};

const capKey = (error: AppError, words: WordsTable): string | undefined => {
  if (error.code !== 'BUDGET_CAP_REACHED' || error.cap === undefined) return undefined;
  const key = `i18n.error.BUDGET_CAP.${error.cap}`;
  return resolveEntry(words, 'en', key) === undefined ? undefined : key;
};

/** The words for an error's code. Never its detail. */
export const sayError = (error: AppError, reader: Reader): string => {
  const words = table();
  const key = capKey(error, words) ?? `i18n.error.${error.code}`;
  const found = resolveEntry(words, reader.language, key);
  return found === undefined ? '' : render(found.text, {}, reader, words);
};
