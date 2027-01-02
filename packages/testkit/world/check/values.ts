// Finds money, dates, times and addresses in a text, on a mockup and in the story alike.
import { MONTH, monthOf } from './calendar-words.ts';

const LAKH = 100_000;
const MINUTES = 60;
const NOON = 12 * MINUTES;
const pad = (n: number | string): string => String(n).padStart(2, '0');
const all = (text: string, pattern: RegExp): RegExpExecArray[] => [...text.matchAll(pattern)];

export const emailsIn = (text: string): string[] =>
  all(text, /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g).map(([email]) => email.toLowerCase());

/** `digits` is how many stand after the point, because ₹1.85L says no more than that of 185,000. */
export type Amount = { text: string; value: number; lakh: boolean; digits: number };
/** With a sign of any money, or with the commas of a large number: a column of a table says its sign once, at the top. */
export const amountsIn = (text: string): Amount[] =>
  all(text, /(?<![\d,.])(\p{Sc}\s?)?(\d+(?:,\d{2,3})*(?:\.\d+)?)(\s?(?:L|लाख)(?!\p{L}))?(?!,?\d)/gu)
    .filter(([, sign, number = '']) => sign !== undefined || number.includes(','))
    .map(([whole, , number = '', lakh]) => ({
      text: whole.trim(),
      value: Number(number.replaceAll(',', '')),
      lakh: lakh !== undefined,
      digits: number.split('.')[1]?.length ?? 0,
    }));
export const inFull = ({ value, lakh }: Amount): number => (lakh ? Math.round(value * LAKH) : value);
export const isShortFor = ({ value, lakh, digits }: Amount, whole: number): boolean =>
  lakh && Math.round((whole * 10 ** digits) / LAKH) === Math.round(value * 10 ** digits);

/** '03-14', and '2027-03-14' when the year stands there too. A month with a year and no day is '2028-06'. */
export type Day = { text: string; day: string };
const MONTH_FIRST = new RegExp(
  `(?<!\\p{L})(${MONTH}) (\\d{1,2})(?: to (\\d{1,2}))?(?:,? (\\d{4}))?(?![\\d:,]*\\d)`,
  'gu',
);
const DAY_FIRST = new RegExp(`(?<![\\d.,:])(\\d{1,2}) (${MONTH})(?: (\\d{4}))?(?![\\p{L}\\p{M}]| \\d)`, 'gu');
const MONTH_ONLY = new RegExp(`(?<!\\p{L})(${MONTH}) (\\d{4})(?!\\d)`, 'gu');
const WRITTEN = /(?<!\d)(\d{4})-(\d\d)(?:-(\d\d))?(?!\d)/g;

const dayOf = (month: number, day: string, year: string | undefined): string =>
  `${year ? `${year}-` : ''}${pad(month)}-${pad(day)}`;
export const daysIn = (text: string): Day[] => [
  ...all(text, MONTH_FIRST).flatMap(([whole, month = '', from = '', to, year]) =>
    [from, to].flatMap((day) => (day ? { text: whole, day: dayOf(monthOf(month), day, year) } : [])),
  ),
  ...all(text, DAY_FIRST).map(([whole, day = '', month = '', year]) => ({
    text: whole,
    day: dayOf(monthOf(month), day, year),
  })),
  ...all(text, MONTH_ONLY).map(([whole, month = '', year]) => ({ text: whole, day: `${year}-${pad(monthOf(month))}` })),
  ...all(text, WRITTEN).map(([whole]) => ({ text: whole, day: whole })),
];

/** `minute` is the minute of the day. `open`: nothing says whether it's before noon or after. */
export type Time = { text: string; minute: number; open: boolean };
const TIME = /(?<![\d:.])(\d{1,2})(?::(\d\d))?(?!\d)(?:\s?(AM|PM)(?!\p{L}))?/gu;
export const timesIn = (text: string): Time[] =>
  all(text, TIME)
    .filter(([, , minutes, half]) => minutes !== undefined || half !== undefined)
    .map(([whole, hour = '', minutes = '0', half]) => {
      const inHalf = half === undefined ? Number(hour) : (Number(hour) % 12) + (half === 'PM' ? 12 : 0);
      return { text: whole, minute: inHalf * MINUTES + Number(minutes), open: half === undefined };
    });
export const otherHalf = (minute: number): number => minute + NOON;
