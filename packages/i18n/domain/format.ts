import type { Millis } from '../../../contracts/protocol/ids.ts';

export type Amount = { amount: number; currency: string };
export type TimePart = 'morning' | 'afternoon' | 'evening' | 'night';

export const pluralCategories = (language: string): readonly string[] => {
  const resolved = new Intl.PluralRules(language).resolvedOptions() as Intl.ResolvedPluralRulesOptions & {
    pluralCategories?: readonly string[];
  };
  return resolved.pluralCategories ?? ['one', 'other'];
};

export const formatNumber = (value: number, language: string): string => new Intl.NumberFormat(language).format(value);

export const formatDay = (at: Millis, language: string, timeZone: string): string =>
  new Intl.DateTimeFormat(language, { timeZone, month: 'short', day: 'numeric' }).format(new Date(at));

export const formatAmount = ({ amount, currency }: Amount, language: string): string => {
  const locale = currency.toUpperCase() === 'INR' ? `${language}-IN` : language;
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
};

export const dayPartOf = (hour: number): TimePart => {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 16) return 'afternoon';
  if (hour >= 16 && hour < 20) return 'evening';
  return 'night';
};

export const clockParts = (
  at: Millis,
  language: string,
  timeZone: string,
): {
  clock: string;
  period: string;
  hour: number;
} => {
  const date = new Date(at);
  const parts = new Intl.DateTimeFormat(language, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const clock = parts
    .filter((p) => p.type === 'hour' || p.type === 'minute' || (p.type === 'literal' && /^[:.]$/.test(p.value)))
    .map((p) => p.value)
    .join('');
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const hour = Number(new Intl.DateTimeFormat('en', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(date));
  return { clock, period, hour };
};
