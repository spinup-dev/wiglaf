import type { AppError, ErrorCode, Millis, Result } from '@app/protocol';

export type Refused = { readonly ok: false; readonly error: AppError };

/** `detail` is for the log. It says what happened, and never an address, a link or a token. */
export const refused = (code: ErrorCode, detail: string, retryAt?: Millis): Refused => ({
  ok: false,
  error: { code, detail, ...(retryAt === undefined ? {} : { retryAt }) },
});

export const done = <T>(value: T): Result<T> => ({ ok: true, value });
