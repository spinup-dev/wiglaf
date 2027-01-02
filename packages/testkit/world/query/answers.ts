import type { CommandId, InputOf, OutputOf, Page } from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../types.ts';

/** How one command is answered from a world alone. It gives the command's own output, and the types hold it to that. */
export type Answer<C extends CommandId> = (world: LanternWorld, input: InputOf<C>) => OutputOf<C>;
export type Answers = { readonly [C in CommandId]?: Answer<C> };

const MOST = 100;
/** The cursor is how many rows came before. */
export const pageOf = <T>(rows: readonly T[], ask: { cursor?: string; limit?: number }): Page<T> => {
  const from = Number(ask.cursor ?? 0);
  const until = from + Math.min(ask.limit ?? MOST, MOST);
  return { rows: rows.slice(from, until), ...(until < rows.length ? { cursor: String(until) } : {}) };
};

/** Every word has to be there, whatever its letters and wherever it stands. */
export const hasWords = (text: string, words: string | undefined): boolean => {
  const here = text.toLowerCase();
  return (words ?? '')
    .toLowerCase()
    .split(/\s+/)
    .every((word) => here.includes(word));
};

export const found = <T>(thing: T | undefined, what: string): T => {
  if (thing === undefined) throw new Error(`There is no ${what} in this world`);
  return thing;
};
