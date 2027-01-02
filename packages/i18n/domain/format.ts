import type { Millis } from '../../../contracts/protocol/ids.ts';

export type Amount = { amount: number; currency: string };
export type TimePart = 'morning' | 'afternoon' | 'evening' | 'night';

export const safeLocale = (language: string): string => {
  for (const candidate of [language, language.replace(/_/g, '-')]) {
    if (!candidate) continue;
    try {
      const [canonical] = Intl.getCanonicalLocales(candidate);
      if (canonical) return canonical;
    } catch {
      // try next candidate
    }
  }
  return 'en';
};

export const safeTimeZone = (timeZone: string): string => {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
};

export const pluralCategories = (language: string): readonly string[] => {
  const resolved = new Intl.PluralRules(safeLocale(language)).resolvedOptions() as Intl.ResolvedPluralRulesOptions & {
    pluralCategories?: readonly string[];
  };
  return resolved.pluralCategories ?? ['one', 'other'];
};

export const pluralCategory = (language: string, count: number): string =>
  new Intl.PluralRules(safeLocale(language)).select(count);

export const formatNumber = (value: number, language: string): string => {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(safeLocale(language), { signDisplay: 'negative' }).format(value);
};

/** Date holds 100 million days on each side of 1970. Intl throws on a finite time outside of that. */
export const isTime = (at: Millis): boolean => !Number.isNaN(new Date(at).getTime());

export const formatDay = (at: Millis, language: string, timeZone: string): string => {
  if (!isTime(at)) return '';
  return new Intl.DateTimeFormat(safeLocale(language), {
    timeZone: safeTimeZone(timeZone),
    month: 'short',
    day: 'numeric',
  }).format(new Date(at));
};

const inrLocale = (locale: string): string => {
  try {
    return new Intl.Locale(locale, { region: 'IN' }).toString();
  } catch {
    return 'en-IN';
  }
};

export const formatAmount = ({ amount, currency }: Amount, language: string): string => {
  if (!Number.isFinite(amount)) return '';
  const code = currency.toUpperCase();
  const base = safeLocale(language);
  const locale = code === 'INR' ? inrLocale(base) : base;
  try {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      trailingZeroDisplay: 'stripIfInteger',
    });
    const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
    const normalized = Math.abs(amount) < 0.5 * 10 ** -digits ? 0 : amount;
    return formatter.format(normalized);
  } catch {
    return '';
  }
};

export const dayPartOf = (hour: number): TimePart => {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 16) return 'afternoon';
  if (hour >= 16 && hour < 20) return 'evening';
  return 'night';
};

const clockSlice = (parts: readonly Intl.DateTimeFormatPart[]): string => {
  const hourIndex = parts.findIndex((p) => p.type === 'hour');
  const minuteIndex = parts.findIndex((p) => p.type === 'minute');
  if (hourIndex < 0 || minuteIndex < 0) {
    return parts
      .filter((p) => p.type === 'hour' || p.type === 'minute')
      .map((p) => p.value)
      .join('');
  }
  const start = Math.min(hourIndex, minuteIndex);
  const end = Math.max(hourIndex, minuteIndex);
  return parts
    .slice(start, end + 1)
    .map((p) => p.value)
    .join('');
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
  const zone = safeTimeZone(timeZone);
  const date = new Date(at);
  const parts = new Intl.DateTimeFormat(safeLocale(language), {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const clock = clockSlice(parts);
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const hour = Number(
    new Intl.DateTimeFormat('en', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(date),
  );
  return { clock, period, hour };
};
