/** One line of the command list: what it may do, who may call it, what goes in and what comes out. */
import type { Right, Risk } from './policy.ts';

type __ContractImports = "import type { Right, Risk } from './policy.ts';";

/** 'person': only from a screen, never offered to a model. 'agent': only from a turn or a helper. */
export type UsedBy = 'person' | 'agent' | 'both';
export interface CommandSpec<I, O, R extends Risk = Risk> {
  readonly risk: R; readonly usedBy: UsedBy; readonly right: Right;
  /** Never there at run time. It carries the two types for InputOf and OutputOf. */
  readonly shape?: { readonly in: I; readonly out: O };
}
type Make<R extends Risk> = <I, O = void>(usedBy?: UsedBy, right?: Right) => CommandSpec<I, O, R>;
const make = <R extends Risk>(risk: R): Make<R> => (usedBy = 'both', right = 'use') => ({ risk, usedBy, right });
export const read = make('read');
export const draft = make('draft');
export const change = make('change');
/** Nobody skips the card, a person who pressed the button included. Their press asks, and the card shows the whole act. */
export const consequential = make('consequential');

/** At most 100 rows. `cursor` is left out on the last page. Rows that are added meanwhile are neither doubled nor skipped. */
export interface Page<T> { rows: readonly T[]; cursor?: string }
export interface PageAsk { cursor?: string; limit?: number }
export type Nothing = Record<string, never>;
