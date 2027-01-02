import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { LiveScreen } from '../../protocol/src/index.ts';
import { visibleTexts } from './check/visible-text.ts';

const ROOT = join(import.meta.dirname, '../../..');
const RECORDED = join(ROOT, 'tests/fixtures/screens');
const screens = readdirSync(RECORDED).map((file) => file.replace('.json', ''));

/** Words a person reads. The rest of a recorded screen is names of things, paths and what a press says. */
const WORDS = new Set(['title', 'line', 'label', 'text', 'ask', 'hint', 'detail', 'note']);
const NOT_READ = new Set(['action', 'madeFrom']);
const wordsAt = (key: string, value: unknown): string[] => {
  if (NOT_READ.has(key)) return [];
  if (typeof value === 'string') return WORDS.has(key) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap((one) => wordsAt(key === 'chips' ? 'text' : '', one));
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([inside, one]) => wordsAt(inside, one));
};
/** Words that a part needs and the drawing leaves out: the head of a column on the phone, and what a number counts. */
const NOT_DRAWN: Readonly<Record<string, readonly string[]>> = {
  PhoneLiveAsk: ['Who', 'When', 'Worth', 'Not paid yet'],
};

test.each(screens)('%s says what its mockup says, word for word', (id) => {
  const on = id.startsWith('Phone') ? 'phone' : 'web';
  const drawn = visibleTexts(readFileSync(join(ROOT, `design/screens/${on}/dark/${id}.html`), 'utf8')).join(' ');
  const screen = JSON.parse(readFileSync(join(RECORDED, `${id}.json`), 'utf8')) as LiveScreen;
  const made = wordsAt('', screen).flatMap((words) => words.split(/(?<=\.) /));
  const missing = made.filter((words) => !drawn.includes(words.replace(/\.$/, '')));
  expect(missing.filter((words) => !NOT_DRAWN[id]?.includes(words))).toEqual([]);
});
