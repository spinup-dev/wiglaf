// I18-4: a sentence is one entry with places for names and numbers. Each count has every plural form its language needs, and each date, hour, amount and list goes through Intl.
//
// The function to build, in packages/i18n/rules/index.ts: sentenceFaults(files: Record<string, string>): string[]
// Each fault is a line that begins with "path:line". Only code of packages/i18n itself may format, and tests may do as they like.
// - Joined words: what t() or say() gives, put together with anything else, by +, in a template, with join() or concat(), or beside a value or other words between the same two tags.
//   Two entries in two boxes of their own are fine, and so is a name of an entry that is put together.
// - A date, an hour, a number, an amount or a list made into text by hand or with Intl.
// - In word files: an entry with {{count}} that lacks a form its language has in Intl.PluralRules, a sign of money written before a place,
//   and an entry that another language of LANGUAGES has and this one lacks. That line begins with the file that lacks it, and names the entry.
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../contracts/protocol/ids.ts';
import { type Files, fileWith, LINE } from '../F05/built.ts';
import { DANA, MEERA, MORNING, productFiles, type Reader, rulesOf } from './built.ts';
import { copyWith, once } from './copy.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const MAIL = 'services/gateway/src/mail.ts';
const EN = 'packages/blocks/tasks/words/en.json';
const HI = 'packages/blocks/tasks/words/hi.json';
const faultsIn = async (files: Files): Promise<string[]> => (await rulesOf()).sentenceFaults(files);
const expectOne = (faults: string[], file: string): void => {
  expect(faults).toHaveLength(1);
  expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
};

const PLANTS: [what: string, file: string, line: string][] = [
  ['an entry and a name', WEB, "export const Row = ({ t, name }: Props) => <p>{t('tasks.sentTo')} {name}</p>;"],
  ['a name and an entry', WEB, "export const Row = ({ t, name }: Props) => <p>{name} {t('tasks.sent')}</p>;"],
  ['two entries', WEB, "export const Row = ({ t }: Props) => <p>{t('tasks.sent')} {t('tasks.today')}</p>;"],
  ['two entries with +', WEB, "export const title = (t: T) => t('tasks.sent') + t('tasks.today');"],
  ['an entry and a dot', MAIL, "export const title = say({ say: 'mail.sent' }, reader) + '.';"],
  ['an entry in a template', WEB, `export const title = (t: T, name: string) => \`\${t('tasks.sentTo')} \${name}\`;`],
  ['entries in a list', WEB, "export const title = (t: T) => [t('tasks.sent'), t('tasks.today')].join(' ');"],
  ['an entry and concat()', WEB, "export const title = (t: T, name: string) => t('tasks.sentTo').concat(name);"],
  ['a list made by hand', WEB, "export const Row = ({ names }: Props) => <p>{names.join(', ')}</p>;"],
  ['a date', WEB, 'export const Row = ({ at }: Props) => <p>{new Date(at).toLocaleDateString()}</p>;'],
  ['an hour', WEB, "export const Row = ({ at }: Props) => <p>{new Date(at).toLocaleTimeString('en-US')}</p>;"],
  ['a date on the server', MAIL, "export const when = (at: Date) => at.toLocaleString('hi-IN');"],
  ['a date of the machine', MAIL, 'export const when = (at: Date) => at.toDateString();'],
  ['an hour made by hand', WEB, `export const hour = (at: Date) => \`\${at.getHours()}:\${at.getMinutes()}\`;`],
  ['a number', WEB, 'export const Row = ({ seats }: Props) => <p>{seats.toLocaleString()}</p>;'],
  ['a number with two places', WEB, 'export const Row = ({ hours }: Props) => <p>{hours.toFixed(2)}</p>;'],
  ['an amount made by hand', WEB, `export const price = (rupees: number) => \`₹\${rupees}\`;`],
  ['an amount made with +', WEB, "export const price = (dollars: number) => '$' + dollars;"],
  ['Intl for dates', WEB, "export const dates = new Intl.DateTimeFormat('en', { dateStyle: 'long' });"],
  [
    'Intl for numbers',
    MAIL,
    "export const sums = new Intl.NumberFormat('hi', { style: 'currency', currency: 'INR' });",
  ],
  ['Intl for lists', WEB, "export const lists = new Intl.ListFormat('en');"],
  ['Intl for what was', WEB, "export const ago = new Intl.RelativeTimeFormat('en').format(-1, 'day');"],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['one entry with places', WEB, "export const Row = ({ t, name }: Props) => <p>{t('tasks.sentTo', { name })}</p>;"],
  [
    'an entry beside an icon',
    WEB,
    'export const Row = ({ t }: Props) => <p><Icon name="check" /> {t(\'tasks.sent\')}</p>;',
  ],
  [
    'two entries in boxes of their own',
    WEB,
    "export const Row = ({ t }: Props) => <div><b>{t('tasks.sent')}</b><span>{t('tasks.today')}</span></div>;",
  ],
  ['one of two entries', WEB, "export const Row = ({ t, on }: Props) => <p>{on ? t('tasks.on') : t('tasks.off')}</p>;"],
  [
    'a name of an entry, put together',
    WEB,
    `export const Row = ({ t, state }: Props) => <p>{t(\`tasks.\${state}\`)}</p>;`,
  ],
  ['classes', WEB, `export const Row = ({ more, title }: Props) => <p className={\`flex \${more}\`}>{title}</p>;`],
  ['classes in a list', WEB, "export const look = (...names: string[]) => names.filter(Boolean).join(' ');"],
  ['an address', MAIL, `export const refOf = (block: string, id: string) => \`item://\${block}/task/\${id}\`;`],
  ['a sum', MAIL, 'export const end = (from: number, minutes: number) => from + minutes * 60_000;'],
  ['a time for another program', MAIL, 'export const stamp = (at: number) => new Date(at).toISOString();'],
  ['a comment', WEB, "// It was t('tasks.sent') + name once, with toLocaleString()."],
  [
    'packages/i18n itself',
    'packages/i18n/domain/day.ts',
    "export const day = (at: number) => new Intl.DateTimeFormat('en').format(at);",
  ],
  [
    'a test',
    'packages/blocks/tasks/domain/day.test.ts',
    "export const day = (at: number) => new Intl.DateTimeFormat('en').format(at);",
  ],
];

describe('I18-4, in code', () => {
  it('finds nothing in this repo', async () => {
    const files = productFiles();
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(await faultsIn(files)).toEqual([]);
  });
  it.each(PLANTS)('finds %s', async (_, file, line) => {
    expectOne(await faultsIn({ [file]: fileWith(line) }), file);
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await faultsIn({ [file]: fileWith(line) })).toEqual([]);
  });
});

/** Both word files, each with its entries on the third line. */
const pair = (en: unknown, hi: unknown): Files => ({
  [EN]: fileWith(JSON.stringify(en)),
  [HI]: fileWith(JSON.stringify(hi)),
});
const LEFT = { left_one: '{{count}} task left', left_other: '{{count}} tasks left' };
const LEFT_HI = { left_one: '{{count}} काम बाकी', left_other: '{{count}} काम बाकी' };

describe('I18-4, in word files', () => {
  it('lets two whole files through', async () => {
    const more = { sent: 'Sent to {{name}}', card: { title: 'Send {{total}} by {{at, hour}}?' } };
    const moreHi = { sent: '{{name}} को भेजा', card: { title: '{{at, hour}} तक {{total}} भेजें?' } };
    expect(await faultsIn(pair({ ...LEFT, ...more }, { ...LEFT_HI, ...moreHi }))).toEqual([]);
  });
  it('finds a count with no forms at all, in each language', async () => {
    const faults = await faultsIn(pair({ left: '{{count}} tasks left' }, { left: '{{count}} काम बाकी' }));
    expect(faults).toHaveLength(2);
    expect(faults.find((fault) => fault.startsWith(`${EN}:${LINE}`))).toContain('left');
    expect(faults.find((fault) => fault.startsWith(`${HI}:${LINE}`))).toContain('left');
  });
  it.each(['left_one', 'left_other'])('finds a count that lacks %s', async (form) => {
    const some = Object.fromEntries(Object.entries(LEFT_HI).filter(([name]) => name !== form));
    const faults = await faultsIn(pair(LEFT, some));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${HI}\\b.*left`));
  });
  it('finds a count without its forms, deeper in the file', async () => {
    const faults = await faultsIn(pair({ card: { left: '{{count}} left' } }, { card: { left: '{{count}} बाकी' } }));
    expect(faults).toHaveLength(2);
  });
  it.each([
    ['Hindi', { sent: 'Sent', saved: 'Saved' }, { sent: 'भेजा' }, HI],
    ['English', { sent: 'Sent' }, { sent: 'भेजा', saved: 'रखा' }, EN],
    ['Hindi, deeper in the file', { card: { sent: 'Sent', saved: 'Saved' } }, { card: { sent: 'भेजा' } }, HI],
  ])('finds an entry that %s lacks', async (_, en, hi, file) => {
    const faults = await faultsIn(pair(en, hi));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}\\b.*saved`));
  });
  it('finds a whole word file that is not there', async () => {
    const faults = await faultsIn({ [EN]: fileWith('{ "sent": "Sent" }') });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults.filter((fault) => !fault.startsWith(HI))).toEqual([]);
  });
  it("doesn't take the words of one package for those of another", async () => {
    const other = 'packages/blocks/docs/words/hi.json';
    const faults = await faultsIn({ ...pair({ sent: 'Sent' }, {}), [other]: fileWith('{ "sent": "भेजा" }') });
    expect(faults.some((fault) => fault.startsWith(HI))).toBe(true);
    expect(faults.some((fault) => fault.startsWith('packages/blocks/docs/words/en.json'))).toBe(true);
  });
  it('finds a sign of money written before a place', async () => {
    expectOne(await faultsIn(pair({ cost: 'It costs ₹{{price}}' }, { cost: 'दाम {{price}}' })), EN);
  });
});

/** What a person reads. The forms to expect are those of design/story.json and of the mockup MainHindi: ₹1,85,000 in English too, $20 and $1.84, and "सुबह 8:52".
 *  Where languages differ in more than Intl knows by itself, such as the part of the day in Hindi, the word file says so: no code may name a language (I18-7). */
describe('I18-4, what comes out', () => {
  const EN_WORDS = { ...LEFT, costs: 'It costs {{total}}.', from: 'From {{at, hour}}' };
  const HI_WORDS = { ...LEFT_HI, left_one: 'बस {{count}} काम बाकी', costs: 'दाम {{total}} है।', from: '{{at, hour}} से' };
  const copy = once(() => copyWith({ 'packages/blocks/badges': { en: EN_WORDS, hi: HI_WORDS } }));
  type Values = Exclude<Line, string>['with'];
  const said = async (entry: string, values: NonNullable<Values>, reader: Reader): Promise<string> =>
    (await copy().words()).say({ say: `badges.${entry}`, with: values }, reader);

  it.each([
    [0, '0 tasks left', 'बस 0 काम बाकी'],
    [1, '1 task left', 'बस 1 काम बाकी'],
    [2, '2 tasks left', '2 काम बाकी'],
    [21, '21 tasks left', '21 काम बाकी'],
  ])('%i takes the form of its language', async (count, en, hi) => {
    expect(await said('left', { count }, DANA)).toBe(en);
    expect(await said('left', { count }, MEERA)).toBe(hi);
  });
  it('writes a big number as its reader does', async () => {
    expect(await said('left', { count: 1_234_567 }, DANA)).toBe('1,234,567 tasks left');
    expect(await said('left', { count: 1_234_567 }, MEERA)).toBe('12,34,567 काम बाकी');
  });
  it.each([
    [185_000, 'INR', '₹1,85,000'],
    [140, 'INR', '₹140'],
    [20, 'USD', '$20'],
    [1.84, 'USD', '$1.84'],
    [2.5, 'USD', '$2.50'],
    [1_250, 'USD', '$1,250'],
  ])('writes %f %s as %s, in both languages', async (amount, currency, wanted) => {
    expect(await said('costs', { total: { amount, currency } }, DANA)).toBe(`It costs ${wanted}.`);
    expect(await said('costs', { total: { amount, currency } }, MEERA)).toBe(`दाम ${wanted} है।`);
  });
  it('says the hour as its reader does', async () => {
    const evening = MORNING + 9 * 3_600_000;
    expect(await said('from', { at: { at: MORNING } }, { ...DANA, timeZone: 'Asia/Kolkata' })).toMatch(
      /^From 9:10\sAM$/,
    );
    expect(await said('from', { at: { at: MORNING } }, MEERA)).toMatch(/^सुबह 9:10 (बजे )?से$/);
    expect(await said('from', { at: { at: evening } }, MEERA)).toMatch(/^शाम 6:10 (बजे )?से$/);
  });
});
