// Everything the story says, ready to be looked up.
import { KnownNames, type Name } from './names.ts';
import {
  type Amount,
  amountsIn,
  type Day,
  daysIn,
  emailsIn,
  inFull,
  isShortFor,
  otherHalf,
  type Time,
  timesIn,
} from './values.ts';

type Told = { texts: string[]; numbers: number[] };
/** Keys count too: some lists are kept by name, such as what each task cost. */
const listen = (value: unknown, told: Told): Told => {
  if (typeof value === 'string') told.texts.push(value);
  else if (typeof value === 'number') told.numbers.push(value);
  else if (Array.isArray(value)) for (const one of value) listen(one, told);
  else if (typeof value === 'object' && value !== null) {
    for (const [key, one] of Object.entries(value)) {
      told.texts.push(key);
      listen(one, told);
    }
  }
  return told;
};

const NOON = 12 * 60;
/** '2027-03-14' is also March 14, and in March 2027. */
const waysToSay = (day: string): string[] => (day.length > 7 ? [day, day.slice(5), day.slice(0, 7)] : [day]);

export class StoryFacts {
  private readonly emails: ReadonlySet<string>;
  private readonly numbers: ReadonlySet<number>;
  private readonly days: ReadonlySet<string>;
  private readonly minutes: ReadonlySet<number>;
  private readonly names: KnownNames;

  constructor(story: unknown) {
    const { texts, numbers } = listen(story, { texts: [], numbers: [] });
    this.emails = new Set(texts.flatMap(emailsIn));
    this.numbers = new Set([...numbers, ...texts.flatMap(amountsIn).map(inFull)]);
    this.days = new Set(texts.flatMap(daysIn).flatMap(({ day }) => waysToSay(day)));
    const noon = texts.some((text) => /\bnoon\b/i.test(text)) ? [NOON] : [];
    this.minutes = new Set([...texts.flatMap(timesIn).map(({ minute }) => minute), ...noon]);
    this.names = new KnownNames(texts);
  }

  hasEmail = (email: string): boolean => this.emails.has(email);
  hasAmount = (amount: Amount): boolean =>
    this.numbers.has(inFull(amount)) || [...this.numbers].some((whole) => isShortFor(amount, whole));
  hasDay = ({ day }: Day): boolean => this.days.has(day);
  /** A screen may leave out AM and PM where it's plain, and then either half of the day will do. */
  hasTime = ({ minute, open }: Time): boolean =>
    this.minutes.has(minute) || (open && this.minutes.has(otherHalf(minute)));
  hasName = (name: Name): boolean => this.names.has(name);
}
