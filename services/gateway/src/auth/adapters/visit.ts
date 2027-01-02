import { AsyncLocalStorage } from 'node:async_hooks';
import type { Language } from '@app/protocol';
import type { Note } from '../domain/note.ts';

/**
 * What belongs to the one request that Better Auth is answering. Better Auth calls back for a hash, a mail and a new person,
 * and gives those calls no place for it.
 */
export type Visit = {
  /** What only this browser has, in a cookie. A link is bound to it. */
  readonly browser: string;
  readonly language: Language;
  readonly note?: Note | undefined;
  readonly onLink?: (link: { url: string; token: string }) => void;
};

const visits = new AsyncLocalStorage<Visit>();
export const during = <T>(visit: Visit, work: () => Promise<T>): Promise<T> => visits.run(visit, work);
export const visitNow = (): Visit | undefined => visits.getStore();
