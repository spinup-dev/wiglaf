import { type AppError, ERROR_STATUS } from '../../../protocol/src/index.ts';

/** What a device hears when its line is closed. Never more than a code: the rest is for the log. */
export interface Closing {
  readonly code: number;
  readonly reason: string;
}

/** 4000 and the HTTP status of the error, so 4401 is "sign in again". */
export const closingOf = ({ code }: Pick<AppError, 'code'>): Closing => ({
  code: 4000 + ERROR_STATUS[code],
  reason: code,
});
export const NO_TOKEN = closingOf({ code: 'NOT_SIGNED_IN' });
/** 1013 of RFC 6455: come back later. A new line gets all that this one missed. */
export const COME_BACK: Closing = { code: 1013, reason: 'COME_BACK' };
export const BROKEN: Closing = { code: 1011, reason: 'INTERNAL' };
