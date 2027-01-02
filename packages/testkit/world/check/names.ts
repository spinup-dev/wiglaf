// A name is a word with a capital where a sentence doesn't ask for one.
import { isOfCalendar } from './calendar-words.ts';

const WORD = String.raw`\p{Lu}[\p{L}\p{M}\d]*`;
/** "Meera Nair", "Pixel & Pine", "Rohan’s Kitchen". A number or a small letter ends it. */
const RUN = new RegExp(`(?<![\\p{L}\\d@#./_])${WORD}(?:(?:[’']s)? (?:& )?${WORD})*`, 'gu');
/** What stands before the first word of a sentence, a title or something that's quoted. */
const OPENS = /(?:^|[.!?:·|(“"‘\n]\s*)$/u;
const ORDINARY = new Set(['I', 'AM', 'PM', 'L', 'US']);

export type Name = { text: string; words: readonly string[]; opens: boolean };
const wordsOf = (text: string): string[] => text.split(/[^\p{L}\p{M}\d]+/u).filter(Boolean);
const isName = (word: string): boolean => word !== 's' && !ORDINARY.has(word) && !isOfCalendar(word);

/** A run is cut where the calendar or the word "I" stands in it: "Due January" names nobody, "Friday Zara Kapoor" does. */
const cutUp = (words: readonly string[]): string[][] => {
  const pieces: string[][] = [[]];
  for (const word of words) {
    if (word === 's' || isName(word)) pieces.at(-1)?.push(word);
    else pieces.push([]);
  }
  return pieces;
};
export const namesIn = (text: string): Name[] =>
  [...text.matchAll(RUN)].flatMap((match) => {
    const opens = OPENS.test(text.slice(0, match.index));
    return cutUp(wordsOf(match[0])).flatMap((words, i) =>
      words.length === 0 ? [] : { text: match[0], words, opens: opens && i === 0 },
    );
  });

/** The names of one text. "Ask Priya" opens a sentence, so its first word may be an ordinary one: then the rest has to be a
 *  name from its beginning. So "Ask Priya" is known, and "Zara Nair" isn't, although there's a Meera Nair. */
export class KnownNames {
  private readonly text: string;
  private readonly alone = new Set<string>();

  constructor(texts: readonly string[]) {
    this.text = texts.map((text) => ` ${wordsOf(text).join(' ')} `).join('\n');
    for (const { words } of texts.flatMap(namesIn)) {
      words.forEach((_, i) => {
        this.alone.add(words.slice(0, i + 1).join(' '));
      });
    }
  }

  has({ words, opens }: Name): boolean {
    if (this.text.includes(` ${words.join(' ')} `)) return true;
    return opens && (words.length === 1 || this.alone.has(words.slice(1).join(' ')));
  }
}
