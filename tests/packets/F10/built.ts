// What F10 builds, as its tests call it. Everything else about packages/i18n is the builder's own.
//
// packages/i18n/index.ts
//   say(line: Line, reader: Reader): string               a line of contracts/protocol/ids.ts, in the words, the clock and the numbers of whoever reads it
//   sayError(error: AppError, reader: Reader): string     the words for an error's code. Never its detail
//
// packages/i18n/gen.ts
//   make(), which pnpm gen calls. It puts the words/<language>.json of every package, block, service and app together.
//
// packages/i18n/rules/index.ts, a door of its own, so that no app loads it
//   wordFaults(files): string[]        I18-1
//   sentenceFaults(files): string[]    I18-4
//   Both get paths with their texts, and give one line for each faulty line: "path:line what's wrong".
//
// How a word file is written. It's what i18next reads:
// - An entry is called by its package's folder first: "added" in packages/blocks/tasks/words/en.json is tasks.added. So two packages never claim one name.
// - A place is {{name}}. A number and an amount know by themselves what they are. A time says which part of it shows: {{at, day}} or {{at, hour}}.
// - The number that picks the plural form is called count, and the forms are added_one, added_other, and what else the language has.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AppError } from '../../../contracts/protocol/errors.ts';
import type { Line, Millis } from '../../../contracts/protocol/ids.ts';
import { type Files, filesIn, HERE } from '../F05/built.ts';

/** Who reads. The language is one of LANGUAGES, which the test of I18-7 makes longer. */
export type Reader = { language: string; timeZone: string };
export type Words = {
  say: (line: Line, reader: Reader) => string;
  sayError: (error: AppError, reader: Reader) => string;
};
type Look = (files: Files) => string[];
export type Rules = { wordFaults: Look; sentenceFaults: Look };

export const MEERA: Reader = { language: 'hi', timeZone: 'Asia/Kolkata' };
export const DANA: Reader = { language: 'en', timeZone: 'America/New_York' };
/** Tuesday, January 5, 2027, 9:10 AM in Kolkata, as on most mockups. In New York it's still Monday, 10:40 PM. */
export const MORNING: Millis = Date.UTC(2027, 0, 5, 3, 40);

const PACKAGE = 'packages/i18n';
const opened = async <T>(root: string, door: string, names: (keyof T & string)[]): Promise<T> => {
  const path = join(root, PACKAGE, door);
  if (!existsSync(path)) throw new Error(`not built: F10. There is no ${PACKAGE}/${door}`);
  const found = (await import(/* @vite-ignore */ pathToFileURL(path).href)) as T;
  const missing = names.find((name) => typeof found[name] !== 'function');
  if (missing) throw new Error(`not built: F10. ${PACKAGE}/${door} gives no ${missing}`);
  return found;
};
/** The words of this repo, or those of a copy of it. */
export const wordsOf = (root = HERE): Promise<Words> => opened<Words>(root, 'index.ts', ['say', 'sayError']);
export const rulesOf = (root = HERE): Promise<Rules> =>
  opened<Rules>(root, 'rules/index.ts', ['wordFaults', 'sentenceFaults']);

/** Everything in this repo that may reach a screen. */
export const productFiles = (): Files => filesIn('apps', 'packages', 'services', 'products');
