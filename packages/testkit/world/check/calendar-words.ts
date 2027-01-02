/** The names of months and days, as a screen writes them. Hindi has its own, and no short ones on any mockup. */
const ENGLISH = 'January February March April May June July August September October November December'.split(' ');
const HINDI = 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' ');
const WEEKDAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const short = (name: string): string => name.slice(0, 3);

const numbered = (names: readonly string[]): [string, number][] => names.map((name, i) => [name, i + 1]);
const MONTHS = new Map([...numbered(ENGLISH), ...numbered(ENGLISH.map(short)), ...numbered(HINDI)]);

/** For a regular expression, longest first, so that "Jan" doesn't end "January" too soon. */
export const MONTH = [...MONTHS.keys()].sort((a, b) => b.length - a.length).join('|');
export const monthOf = (name: string): number => MONTHS.get(name) ?? 0;
/** 1 is January. */
export const monthName = (month: number): string => ENGLISH[month - 1] ?? '';
/** 0 is Sunday, as in weekdayOf(). */
export const weekdayName = (day: number): string => WEEKDAYS.at(day - 1) ?? '';
/** A day's name is never somebody's. */
export const isOfCalendar = (word: string): boolean =>
  MONTHS.has(word) || WEEKDAYS.some((day) => day === word || short(day) === word);
