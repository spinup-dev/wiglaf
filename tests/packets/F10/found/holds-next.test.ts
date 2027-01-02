// Things tried on packages/i18n after the build was mended that held up. Kept runnable so regressions are caught.
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { fileWith } from '../../F05/built.ts';
import { DANA, MEERA, MORNING, type Reader, rulesOf } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const EN = {
  hello: 'Hello {{name}}',
  total: 'Total {{n}}',
  left_one: '{{count}} task left',
  left_other: '{{count}} tasks left',
  costs: 'It costs {{total}}',
  on: 'On {{at, day}}',
  at: 'At {{at, hour}}',
};
const HI = {
  hello: 'नमस्ते {{name}}',
  total: 'कुल {{n}}',
  left_one: 'बस {{count}} काम बाकी',
  left_other: '{{count}} काम बाकी',
  costs: 'दाम {{total}} है',
  on: '{{at, day}} को',
  at: '{{at, hour}} पर',
};
const BN = {
  costs: 'দাম {{total}}',
};
const copy = once(() => copyWith({ 'packages/blocks/badges': { en: EN, hi: HI, bn: BN } }, ['en', 'hi', 'bn']));
const words = async () => await copy().words();
const say = async (line: Line, reader: Reader = DANA): Promise<string> => (await words()).say(line, reader);

describe('F10 third look checks that held', () => {
  it('formats money edge cases across currencies, locales and huge values', async () => {
    const costs = (amount: number, currency: string, reader: Reader = DANA): Promise<string> =>
      say({ say: 'badges.costs', with: { total: { amount, currency } } }, reader);

    expect(await costs(-1.234, 'KWD')).toMatch(/^It costs -KWD[\s\u00a0]1\.234$/);
    expect(await costs(0.0004, 'KWD')).toMatch(/^It costs KWD[\s\u00a0]0$/);
    expect(await costs(0.005, 'USD')).toBe('It costs $0.01');
    expect(await costs(5, 'usd')).toBe('It costs $5');
    expect(await costs(5, 'ZZZ')).toMatch(/^It costs ZZZ[\s\u00a0]5$/);
    expect(await costs(185_000, 'INR', { language: 'bn', timeZone: 'Asia/Kolkata' })).toBe('দাম ₹১,৮৫,০০০');
    expect(await costs(185_000, 'INR', { language: 'en_US', timeZone: 'UTC' })).toBe('It costs ₹1,85,000');
    const arabic = await costs(185_000, 'INR', { language: 'ar', timeZone: 'Asia/Kolkata' });
    expect(arabic).toContain('₹');
    expect(arabic).toContain('185');
    const huge = await costs(1e308, 'USD');
    expect(huge.startsWith('It costs $100,000,000,000,000')).toBe(true);
    expect(huge).not.toMatch(/NaN|Infinity/);
  });

  it('handles New York DST changes and odd-offset zones', async () => {
    const ny: Reader = { language: 'en', timeZone: 'America/New_York' };
    const hour = (at: number, reader: Reader = DANA): Promise<string> =>
      say({ say: 'badges.at', with: { at: { at } } }, reader);

    expect(await hour(Date.UTC(2027, 2, 14, 6, 59), ny)).toBe('At 1:59 AM');
    expect(await hour(Date.UTC(2027, 2, 14, 7, 0), ny)).toBe('At 3:00 AM');
    expect(await hour(Date.UTC(2026, 10, 1, 5, 59), ny)).toBe('At 1:59 AM');
    expect(await hour(Date.UTC(2026, 10, 1, 6, 0), ny)).toBe('At 1:00 AM');

    const kathmandu: Reader = { language: 'en', timeZone: 'Asia/Kathmandu' };
    const chatham: Reader = { language: 'en', timeZone: 'Pacific/Chatham' };
    const stJohns: Reader = { language: 'en', timeZone: 'America/St_Johns' };
    expect(await hour(MORNING, kathmandu)).toBe('At 9:25 AM');
    expect(await hour(MORNING, chatham)).toBe('At 5:25 PM');
    expect(await hour(MORNING, stJohns)).toBe('At 12:10 AM');
  });

  // Only the digits. These languages have no i18n/words file here, so the order of clock and day period is the English one,
  // and nothing says that it's right for them.
  it('keeps locale clock digits in de, zh-TW, ar and ja', async () => {
    const at = (reader: Reader): Promise<string> => say({ say: 'badges.at', with: { at: { at: MORNING } } }, reader);
    expect(await at({ language: 'de', timeZone: 'Europe/Berlin' })).toContain('4:40');
    expect(await at({ language: 'zh-TW', timeZone: 'Asia/Taipei' })).toContain('11:40');
    expect(await at({ language: 'ar', timeZone: 'Asia/Kolkata' })).toContain('9:10');
    expect(await at({ language: 'ja', timeZone: 'Asia/Tokyo' })).toContain('12:40');
  });

  it('handles a non-leap century month-end and valid extreme Date boundaries', async () => {
    const on = (at: number, reader: Reader = DANA): Promise<string> =>
      say({ say: 'badges.on', with: { at: { at } } }, reader);
    expect(await on(Date.UTC(2100, 2, 1, 0, 0))).toBe('On Feb 28');
    expect(await on(Date.UTC(2100, 1, 28, 18, 30), MEERA)).toBe('1 मार्च को');
    expect(await on(8.64e15)).not.toMatch(/NaN|Invalid/);
    expect(await on(-8.64e15)).not.toMatch(/NaN|Invalid/);
  });

  it('handles region, uppercase, underscore, unknown and malformed reader language tags', async () => {
    const left = (language: string): Promise<string> =>
      say({ say: 'badges.left', with: { count: 3 } }, { language, timeZone: 'UTC' });
    expect(await left('hi-IN')).toBe('3 काम बाकी');
    expect(await left('EN')).toBe('3 tasks left');
    expect(await left('hi_IN')).toBe('3 काम बाकी');
    expect(await left('fr')).toBe('3 tasks left');
    expect(await left('xx_ZZ_!!')).toBe('3 tasks left');
    expect(await left('')).toBe('3 tasks left');
    expect(await left('und')).toBe('3 tasks left');
    expect(await say({ say: 'badges.left', with: { count: -0.5 } }, MEERA)).toBe('बस -0.5 काम बाकी');
    expect(await say({ say: 'badges.left', with: { count: Number.POSITIVE_INFINITY } })).not.toMatch(/NaN|Infinity/);
  });

  it('leaves a name alone that looks like a place or a replacement pattern', async () => {
    const name = "{{total}} $& $1 <b>t('x')</b>";
    expect(await say({ say: 'badges.hello', with: { name, total: 7 } })).toBe(`Hello ${name}`);
  });

  it('keeps malformed runtime values safe', async () => {
    const w = await words();
    expect(typeof w.sayError({ code: 'toString' as never, detail: '' }, DANA)).toBe('string');
    expect(w.sayError({ code: 'BUDGET_CAP_REACHED', detail: '', cap: 'toString' as never }, DANA)).toBe(
      'The spend limit has been reached.',
    );
    expect(w.sayError(JSON.parse('{"code":"BUDGET_CAP_REACHED","detail":""}') as never, DANA)).toBe(
      'The spend limit has been reached.',
    );
    expect(await say({ say: 'badges.hello', with: { name: null as never } })).toBe('Hello ');
    expect(await say({ say: 'badges.hello', with: { name: ['a'] as never } })).toBe('Hello ');
    expect(await say({ say: 'badges.hello', with: { name: 5n as never } })).toBe('Hello ');
    expect(await say({ say: 'badges.at', with: { at: { at: MORNING } } }, { language: 'en', timeZone: 'UTC+5' })).toBe(
      'At 3:40 AM',
    );
  });

  it('keeps the I18-1 and I18-4 scanners right on honest and missing-key inputs', async () => {
    const rules = await rulesOf();
    const ENJ = 'packages/blocks/tasks/words/en.json';
    const HIJ = 'packages/blocks/tasks/words/hi.json';
    const WEB = 'packages/blocks/tasks/web/row.tsx';

    const missing = rules.sentenceFaults({
      [ENJ]: fileWith('{"a": "x"}'),
      [HIJ]: fileWith('{"b": "y"}'),
    });
    expect(missing.some((fault) => fault.includes('b is missing'))).toBe(true);
    expect(missing.some((fault) => fault.includes('a is missing'))).toBe(true);

    const number = rules.sentenceFaults({ [ENJ]: fileWith('{"a": 42}'), [HIJ]: fileWith('{"a": "y"}') });
    expect(number.some((fault) => fault.startsWith(`${ENJ}:`) && fault.includes('a is missing'))).toBe(true);

    const noOther = rules.sentenceFaults({
      [ENJ]: fileWith('{"left_one":"{{count}} one","left_other":"{{count}} many"}'),
      [HIJ]: fileWith('{"left_one":"{{count}} एक"}'),
    });
    expect(noOther.some((fault) => fault.includes('left lacks other'))).toBe(true);

    const badShape = rules.sentenceFaults({ [ENJ]: fileWith('["x"]'), [HIJ]: fileWith('["y"]') });
    expect(badShape.some((fault) => fault.includes('word file must be a JSON object'))).toBe(true);

    expect(
      rules.wordFaults({
        [WEB]: fileWith("export const Row = ({ t }: P) => <div>{/* Send this later */}<p>{t('x')}</p></div>;"),
      }),
    ).toEqual([]);
    expect(
      rules.wordFaults({
        [WEB]: fileWith('export const re = /<p>Hello<\\/p>/;\nexport const Row = () => <p>{1}</p>;'),
      }),
    ).toEqual([]);
    expect(
      rules.wordFaults({
        [WEB]: fileWith("const doc = '<p>Hello</p>';\nexport const Row = () => <p>{1}</p>;"),
      }),
    ).toEqual([]);
    expect(
      rules.wordFaults({ [WEB]: fileWith('export const Row = () => <button aria-label="Send now" />;') }).length,
    ).toBe(1);
    expect(
      rules.sentenceFaults({
        [WEB]: fileWith("export const Row = ({ t }: P) => <p>{[t('a'), t('b')].join(' - ')}</p>;"),
      }).length,
    ).toBe(1);
  });
});
