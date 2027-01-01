// I18-7: a new language is a line in LANGUAGES and a word file in each package.
// Here it's Polish, which neither English nor Hindi prepares anyone for: four plural forms, and its own words for months. In a copy of this repo it gets its
// line in ids.ts and one word file. That file lacks some words, and packages/i18n itself has no Polish at all. Nothing else changes.

import { describe, expect, it } from 'vitest';
import { ERROR_STATUS, type ErrorCode } from '../../../contracts/protocol/errors.ts';
import type { Line } from '../../../contracts/protocol/ids.ts';
import { filesIn, fileWith } from '../F05/built.ts';
import { DANA, MEERA, MORNING, productFiles, type Reader } from './built.ts';
import { copyWith, once } from './copy.ts';

const EN = {
  hello: 'Good morning, {{name}}',
  left_one: '{{count}} task left',
  left_other: '{{count}} tasks left',
  seats_one: '{{count}} seat',
  seats_other: '{{count}} seats',
  card: { title: 'Send this email?', no: "Don't send" },
  on: 'On {{at, day}}',
};
const HI = {
  hello: 'सुप्रभात, {{name}}',
  left_one: '{{count}} काम बाकी',
  left_other: '{{count}} काम बाकी',
  seats_one: '{{count}} सीट',
  seats_other: '{{count}} सीटें',
  card: { title: 'यह ईमेल भेजें?', no: 'न भेजें' },
  on: '{{at, day}} को',
};
const PL = {
  hello: 'Dzień dobry, {{name}}',
  left_one: 'Zostało {{count}} zadanie',
  left_few: 'Zostały {{count}} zadania',
  left_many: 'Zostało {{count}} zadań',
  left_other: 'Zostało {{count}} zadania',
  card: { title: 'Wysłać ten e-mail?' },
  on: 'Dnia {{at, day}}',
};
const OLA: Reader = { language: 'pl', timeZone: 'Europe/Warsaw' };
const copy = once(() =>
  copyWith({ 'packages/blocks/badges': { en: EN, hi: HI, pl: PL }, 'packages/stamps': { en: EN, hi: HI } }, [
    'en',
    'hi',
    'pl',
  ]),
);
const said = async (line: Line, reader: Reader): Promise<string> => (await copy().words()).say(line, reader);

describe('I18-7', () => {
  it('speaks the third language', async () => {
    expect(await said({ say: 'badges.hello', with: { name: 'Ola' } }, OLA)).toBe('Dzień dobry, Ola');
    expect(await said({ say: 'badges.card.title' }, OLA)).toBe('Wysłać ten e-mail?');
  });
  it.each([
    [1, 'Zostało 1 zadanie'],
    [3, 'Zostały 3 zadania'],
    [5, 'Zostało 5 zadań'],
    [22, 'Zostały 22 zadania'],
  ])('takes its own plural forms: %i', async (count, wanted) => {
    expect(await said({ say: 'badges.left', with: { count } }, OLA)).toBe(wanted);
  });
  it('has its own dates', async () => {
    expect(await said({ say: 'badges.on', with: { at: { at: MORNING } } }, OLA)).toMatch(/^Dnia .*\b5 sty/);
  });

  it('says a word it lacks in English', async () => {
    expect(await said({ say: 'badges.card.no' }, OLA)).toBe("Don't send");
  });
  it('does so with a count, in the forms of English', async () => {
    const seats = (count: number) => said({ say: 'badges.seats', with: { count } }, OLA);
    expect([await seats(1), await seats(3), await seats(5)]).toEqual(['1 seat', '3 seats', '5 seats']);
  });
  it('does so for a package with no Polish file', async () => {
    expect(await said({ say: 'stamps.hello', with: { name: 'Ola' } }, OLA)).toBe('Good morning, Ola');
  });
  it('does so for each error', async () => {
    const { sayError } = await copy().words();
    for (const code of Object.keys(ERROR_STATUS) as ErrorCode[])
      expect(sayError({ code, detail: '' }, OLA)).toBe(sayError({ code, detail: '' }, { ...OLA, language: 'en' }));
  });
  it('leaves the other two as they were', async () => {
    const line: Line = { say: 'badges.left', with: { count: 5 } };
    expect([await said(line, DANA), await said(line, MEERA)]).toEqual(['5 tasks left', '5 काम बाकी']);
    expect(await said({ say: 'badges.card.no' }, MEERA)).toBe('न भेजें');
  });
  it('is looked at by the rule for plural forms too', async () => {
    const { sentenceFaults } = await copy().rules();
    const { left_few: _, ...some } = PL;
    const faultsOf = (pl: unknown) =>
      sentenceFaults({ 'packages/blocks/badges/words/pl.json': fileWith(JSON.stringify(pl)) }).filter((fault) =>
        /^packages\/blocks\/badges\/words\/pl\.json\b.*left/.test(fault),
      );
    expect(faultsOf(PL)).toEqual([]);
    expect(faultsOf(some)).toHaveLength(1);
  });
});

/** The other half of the rule: what would have to change with a new language if someone named one. It's true today, and has to stay so. */
describe('I18-7, nothing else names a language', () => {
  it('finds no code that asks for Hindi, and no table of languages', () => {
    const files = { ...productFiles(), ...filesIn('contracts') };
    const isCode = (path: string) =>
      /\.(tsx?|sql)$/.test(path) && !/\.test\.|\bgenerated\b|^packages\/testkit\//.test(path);
    const named = Object.entries(files)
      .filter(([path]) => isCode(path))
      .flatMap(([path, text]) => text.split('\n').map((line, i) => ({ place: `${path}:${i + 1}`, line })))
      .filter(({ line }) => /(?:[=!]==?|\bcase)\s*['"]hi['"]|[{,\s]['"]?hi['"]?:\s/.test(line));
    expect(named).toEqual([]);
  });
  it('lets the table of people take any language', () => {
    const table = filesIn('contracts')['contracts/postgres/0001_init.sql'] ?? '';
    const allowed = /^\s*language\s.*CHECK \(language ~ '([^']+)'\)/m.exec(table)?.[1];
    expect(allowed).toBeDefined();
    for (const language of ['pl', 'ta', 'pt-BR', 'zh-Hant']) expect(language).toMatch(new RegExp(allowed ?? '$^'));
  });
});
