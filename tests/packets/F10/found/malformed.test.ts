// Faults in packages/i18n/domain/words.ts (line 10), packages/i18n/index.ts (line 34), and domain/format.ts (lines 12-26).
// 1. table[language]?.[key] reads Object.prototype keys ("toString", "constructor"), crashing render with TypeError.
// 2. null in a Line's "with" object (e.g. from a JSON row) throws TypeError on "'at' in value".
// 3. NaN numbers/amounts leak "NaN" to the screen, and NaN timestamps or invalid time zones / locales throw uncaught RangeError.
import { describe, expect, it } from 'vitest';
import type { Line } from '../../../../contracts/protocol/ids.ts';
import { DANA, MORNING } from '../built.ts';
import { copyWith, once } from '../copy.ts';

const EN = {
  hello: 'Hello {{name}}',
  left_one: '{{count}} task left',
  left_other: '{{count}} tasks left',
  costs: 'It costs {{total}}',
  on: 'On {{at, day}}',
  at: 'At {{at, hour}}',
};
const HI = {
  hello: 'नमस्ते {{name}}',
  left_one: '{{count}} काम बाकी',
  left_other: '{{count}} काम बाकी',
  costs: 'दाम {{total}} है',
  on: '{{at, day}} को',
  at: '{{at, hour}} पर',
};
const copy = once(() => copyWith({ 'packages/blocks/badges': { en: EN, hi: HI } }));
const say = async (line: Line, reader = DANA): Promise<string> => (await copy().words()).say(line, reader);

describe('malformed and edge inputs to say()', () => {
  it('does not crash when line.say matches an Object.prototype property', async () => {
    expect(await say({ say: 'toString' })).toBe('toString');
    expect(await say({ say: 'constructor' })).toBe('constructor');
  });

  it('does not crash when a deserialized JSON row carries a null value in with', async () => {
    const row = JSON.parse('{"say":"badges.hello","with":{"name":null}}') as Line;
    expect(await say(row)).toBe('Hello ');
  });

  it('never leaks NaN onto the screen for NaN amounts or counts', async () => {
    expect(await say({ say: 'badges.costs', with: { total: { amount: Number.NaN, currency: 'USD' } } })).not.toContain(
      'NaN',
    );
    expect(await say({ say: 'badges.left', with: { count: Number.NaN } })).not.toContain('NaN');
  });

  it('does not throw uncaught RangeError on NaN timestamps, invalid time zones, or malformed locale tags', async () => {
    const badAt = await say({ say: 'badges.on', with: { at: { at: Number.NaN } } });
    expect(badAt).not.toMatch(/NaN|Invalid/);

    const badZone = await say(
      { say: 'badges.on', with: { at: { at: MORNING } } },
      { language: 'en', timeZone: 'Mars/Olympus' },
    );
    expect(badZone).toMatch(/Jan\s+5/);

    const badLang = await say({ say: 'badges.left', with: { count: 3 } }, { language: 'en_US', timeZone: 'UTC' });
    expect(badLang).toBe('3 tasks left');
  });
});
