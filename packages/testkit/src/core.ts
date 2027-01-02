import type { AppError, Clock, ErrorCode, Result } from '../../protocol/src/index.ts';

/** Tuesday, January 5, 2027, 9:10 AM in Kolkata. */
export const NOW = Date.UTC(2027, 0, 5, 3, 40);

/** What every fake that knows time takes. Without a clock it's always NOW, and nothing ever runs out. */
export interface Timed {
  clock?: Clock;
}
export const nowOf =
  ({ clock }: Timed): (() => number) =>
  () =>
    clock?.now() ?? NOW;
export const MINUTE = 60_000;

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const okVoid = (): Result<void> => ({ ok: true, value: undefined });

export const fail = <T = never>(code: ErrorCode, detail: string, extra: Partial<AppError> = {}): Result<T> => ({
  ok: false,
  error: { code, detail, ...extra },
});

/** WebCrypto, so it's the same in Node and in a browser. */
export const sha256Hex = async (data: Uint8Array): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', data.slice());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

/** Runs one piece of work after the other, in the order they came. */
export const inTurn = (): (<T>(work: () => Promise<T>) => Promise<T>) => {
  let last: Promise<unknown> = Promise.resolve();
  return (work) => {
    const mine = last.then(work, work);
    last = mine.catch(() => undefined);
    return mine;
  };
};

export const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
