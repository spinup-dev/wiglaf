import { expect, test } from 'vitest';
import { noteSchema } from './note.ts';
import { type Paper, stillDue, thatCount } from './papers.ts';
import { languageOf, nameFor } from './person.ts';

test.each([
  ['hi-IN,hi;q=0.9,en;q=0.8', 'hi'],
  ['en-US,en;q=0.9', 'en'],
  ['en;q=0.2,hi;q=0.7', 'hi'],
  ['de,hi;q=0.1', 'hi'],
  ['de-DE', 'en'],
  ['hi;q=0', 'en'],
  ['hi;q=much', 'en'],
  ['', 'en'],
  [null, 'en'],
])('%s is read as %s', (header, language) => {
  expect(languageOf(header)).toBe(language);
});

test.each([
  ['Meera Nair', 'meera@x.test', 'Meera Nair'],
  ['  Meera \n\u202e Nair ', 'meera@x.test', 'Meera Nair'],
  ['', 'meera.nair@x.test', 'meera.nair'],
  [' \u0000 ', 'meera@x.test', 'meera'],
])('%j with %s is called %s', (given, email, name) => {
  expect(nameFor(given, email)).toBe(name);
});
test('a very long name is cut between two signs', () => {
  expect([...nameFor('🛡'.repeat(200), 'a@x.test')]).toHaveLength(80);
});

test.each([
  ['Asia/Kolkata', 'Asia/Kolkata'],
  ['Asia/Calcutta', 'Asia/Calcutta'],
  ['America/Argentina/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
  ['Etc/GMT+5', 'Etc/GMT+5'],
  // Postgres reads the sign of an offset the other way round.
  ['+05:30', 'UTC'],
  ['Mars/Base', 'UTC'],
  ["UTC'; DROP TABLE users", 'UTC'],
])('the time zone %s is kept as %s', (given, zone) => {
  expect(noteSchema.parse({ timeZone: given }).timeZone).toBe(zone);
});
test('a note may leave everything out, and may bring nothing else along', () => {
  expect(noteSchema.parse({})).toEqual({ agreed: [], timeZone: 'UTC' });
  expect(noteSchema.safeParse({ role: 'owner' }).success).toBe(false);
});

const paper = (document: Paper['document'], version: string): Paper => ({ document, version, url: `/${document}` });
test('only a yes to the version that counts now is one', () => {
  const papers = [paper('terms', '2'), paper('privacy', '1')];
  const old = [
    { document: 'terms', version: '1' },
    { document: 'privacy', version: '1' },
  ] as const;
  expect(stillDue(papers, old)).toEqual([papers[0]]);
  expect(thatCount(papers, old)).toEqual([old[1]]);
});
