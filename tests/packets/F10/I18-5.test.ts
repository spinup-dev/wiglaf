// I18-5: our own code never writes a sentence for a screen. It sends an entry and its values, and errors come as a code.
// Two people read the same row: Meera in Hindi in Kolkata, and Dana in English in New York.
import { describe, expect, it } from 'vitest';
import type { LogLine } from '../../../contracts/protocol/commands-settings.ts';
import { type AppError, ERROR_STATUS, type ErrorCode } from '../../../contracts/protocol/errors.ts';
import { LANGUAGES, type Line } from '../../../contracts/protocol/ids.ts';
import type { Files } from '../F05/built.ts';
import { DANA, MEERA, MORNING, productFiles, wordsOf } from './built.ts';
import { copyWith, once } from './copy.ts';

const HINDI = /\p{Script=Devanagari}/u;
/** What no reader may ever see: a place with nothing in it, a value that isn't for people, a name that only code knows. */
const RAW = /\{\{|\}\}|undefined|null|NaN|Invalid|\[object/;
const NEVER = /\b(actor|sandbox|token|tier|llm)s?\b/i;
/** A row as SQLite or Postgres keeps it, and as it comes back. */
const stored = <T>(row: T): T => JSON.parse(JSON.stringify(row)) as T;

const CODES = Object.keys(ERROR_STATUS) as ErrorCode[];
/** Each of these tells a person something else to do, so each has words of its own. */
const APART: ErrorCode[] = [
  'NOT_SIGNED_IN',
  'NOT_ALLOWED',
  'NOT_ALLOWED_HERE',
  'NOT_FOUND',
  'CONFLICT',
  'EXPIRED',
  'NEEDS_YES',
  'RATE_LIMITED',
  'BUDGET_CAP_REACHED',
  'LIMIT_DAY',
  'LIMIT_MESSAGES',
  'LIMIT_SANDBOX',
  'LIMIT_BROWSER',
  'LIMIT_STORAGE',
  'LIMIT_APPS',
  'SLUG_TAKEN',
  'CONNECTION_SIGNED_OUT',
  'NO_MODEL_AVAILABLE',
  'UNCLEAR_OUTCOME',
];

describe('I18-5, errors', () => {
  const faultOf = (code: ErrorCode): AppError => stored({ code, detail: 'pg: relation "hands" is locked by 4711' });

  it.each(CODES)('%s has words in both languages', async (code) => {
    const { sayError } = await wordsOf();
    const [en, hi] = [sayError(faultOf(code), DANA), sayError(faultOf(code), MEERA)];
    expect(en).toMatch(/[a-z]{2,}/);
    expect(en).not.toMatch(HINDI);
    expect(hi).toMatch(HINDI);
    for (const words of [en, hi]) {
      expect(words).not.toMatch(RAW);
      expect(words).not.toMatch(NEVER);
      expect(words).not.toContain(code);
      expect(words).not.toMatch(/pg:|hands|4711/);
    }
  });
  it.each([
    ['English', DANA],
    ['Hindi', MEERA],
  ])('says something else for each fault a person can mend, in %s', async (_, reader) => {
    const { sayError } = await wordsOf();
    expect(new Set(APART.map((code) => sayError(faultOf(code), reader))).size).toBe(APART.length);
  });
  it.each(['task', 'person', 'month', 'house'] as const)('has words when the limit is that of a %s', async (cap) => {
    const { sayError } = await wordsOf();
    const fault: AppError = { code: 'BUDGET_CAP_REACHED', detail: '', cap, retryAt: MORNING };
    expect(sayError(fault, DANA)).not.toMatch(RAW);
    expect(sayError(fault, MEERA)).toMatch(HINDI);
  });
});

const WORDS = {
  en: {
    sent: '{{name}} sent {{file}} to {{to}} at {{at, hour}}',
    asked: 'It cost {{total}}, so it asked first',
    reading_one: 'Reading {{count}} portfolio',
    reading_other: 'Reading {{count}} portfolios',
  },
  hi: {
    sent: '{{at, hour}} पर {{name}} की तरफ़ से {{to}} को {{file}} भेजा गया',
    asked: 'ख़र्च {{total}} था, इसलिए पहले पूछा गया',
    reading_one: '{{count}} पोर्टफ़ोलियो देखा जा रहा है',
    reading_other: '{{count}} पोर्टफ़ोलियो देखे जा रहे हैं',
  },
};
/** A package of each kind, with the same words: a block, a service and an app. */
const copy = once(() =>
  copyWith({ 'packages/blocks/badges': WORDS, 'packages/stamps': WORDS, 'services/post': WORDS, 'apps/kiosk': WORDS }),
);
const who = { name: 'Meera', file: 'Badge order', to: 'Northgate Print' };

describe('I18-5, one row and two readers', () => {
  it.each(['badges', 'stamps', 'post', 'kiosk'])('reads a line of the activity log that %s wrote', async (from) => {
    const row = stored<LogLine>({
      seq: 12,
      at: MORNING,
      kind: 'sent',
      by: { type: 'agent', id: 'agent-1' },
      what: { say: `${from}.sent`, with: { ...who, at: { at: MORNING } } },
      why: { say: `${from}.asked`, with: { total: { amount: 16_800, currency: 'INR' } } },
    });
    const { say } = await copy().words();
    expect(say(row.what, DANA)).toMatch(/^Meera sent Badge order to Northgate Print at 10:40\sPM$/);
    expect(say(row.what, MEERA)).toMatch(/^सुबह 9:10 (बजे )?पर Meera की तरफ़ से Northgate Print को Badge order भेजा गया$/);
    expect(say(row.why ?? '', DANA)).toBe('It cost ₹16,800, so it asked first');
    expect(say(row.why ?? '', MEERA)).toBe('ख़र्च ₹16,800 था, इसलिए पहले पूछा गया');
  });
  it('reads what a helper does now', async () => {
    const line = stored<Line>({ say: 'badges.reading', with: { count: 4 } });
    const { say } = await copy().words();
    expect([say(line, DANA), say(line, MEERA), say(line, DANA)]).toEqual([
      'Reading 4 portfolios',
      '4 पोर्टफ़ोलियो देखे जा रहे हैं',
      'Reading 4 portfolios',
    ]);
  });
  it.each([
    'Booked the Glasshouse until Friday',
    'होटल बुक हो गया',
    'badges.reading',
    'Write {{name}} on each badge, and $t(badges.asked)',
    '<b>120</b> & counting',
    '',
  ])('leaves what a person or a model wrote as it is: %j', async (text) => {
    const { say } = await copy().words();
    expect([say(text, DANA), say(text, MEERA)]).toEqual([text, text]);
  });
  it.each(['O’Brien & Söhne', "D'Souza <mail@example.com>", '{{to}}', '$t(badges.asked)', '$&', 'फूल-वाला'])(
    'leaves a name as it was written: %s',
    async (name) => {
      const { say } = await copy().words();
      const line: Line = { say: 'badges.sent', with: { ...who, name, at: { at: MORNING } } };
      expect(say(line, DANA)).toContain(`${name} sent Badge order to Northgate Print at `);
      expect(say(line, MEERA)).toContain(`${name} की तरफ़ से Northgate Print को `);
    },
  );
});

type Entry = { name: string; text: string };
/** left_one and left_other are one entry, left. An entry that only happens to end in _other stays what it is. */
const flat = (words: object, before: string): Entry[] =>
  Object.entries(words).flatMap(([key, value]) => {
    if (typeof value !== 'string') return flat(value as object, `${before}.${key}`);
    const base = key.replace(/_(one|other)$/, '');
    const isForm = `${base}_one` in words && `${base}_other` in words;
    return [{ name: `${before}.${isForm ? base : key}`, text: value }];
  });
const entriesIn = (files: Files): Entry[] =>
  Object.entries(files).flatMap(([path, text]) => {
    const from = /([^/]+)\/words\/en\.json$/.exec(path)?.[1];
    return from ? flat(JSON.parse(text) as object, from) : [];
  });
type Values = NonNullable<Exclude<Line, string>['with']>;
/** Values for each place of an entry. What a place with a form of its own wants, only its entry knows, so each kind is tried. */
const waysFor = (text: string): Values[] => {
  const places = [...text.matchAll(/\{\{-?\s*(\w+)\s*(,)?/g)].map(([, name = '', hasForm]) => ({ name, hasForm }));
  return [{ at: MORNING }, { amount: 1_200, currency: 'INR' }, 3].map((value) =>
    Object.fromEntries(places.map(({ name, hasForm }) => [name, name === 'count' ? 3 : hasForm ? value : 'Meera'])),
  );
};

describe('I18-5, every entry of this repo', () => {
  it('can be read in each language', async () => {
    const { say } = await wordsOf();
    const entries = entriesIn(productFiles());
    expect(entries.length).toBeGreaterThan(CODES.length / 2);
    const isRead = ({ name, text }: Entry, language: string): boolean =>
      waysFor(text).some((values) => {
        const words = say({ say: name, with: values }, { ...DANA, language });
        return words !== '' && !words.includes(name) && !RAW.test(words);
      });
    const faults = LANGUAGES.flatMap((language) =>
      entries.filter((entry) => !isRead(entry, language)).map(({ name }) => `${name}, ${language}`),
    );
    expect(faults).toEqual([]);
  });
  it('is there for each line that our code sends', async () => {
    await wordsOf();
    const files = productFiles();
    const known = new Set(entriesIn(files).map(({ name }) => name));
    const isOurs = (path: string) => /\.tsx?$/.test(path) && !/\.test\.tsx?$|^packages\/testkit\//.test(path);
    const sent = Object.entries(files)
      .filter(([path]) => isOurs(path))
      .flatMap(([path, text]) =>
        [...text.matchAll(/\bsay:\s*'([\w-]+(?:\.[\w-]+)+)'/g)].map((m) => [path, m[1] ?? '']),
      );
    expect(sent.filter(([, name = '']) => !known.has(name))).toEqual([]);
  });
});
