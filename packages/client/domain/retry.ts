import type { Millis } from '../../protocol/src/index.ts';

const FIRST: Millis = 500;
const LONGEST: Millis = 30_000;
const STEADY: Millis = 30_000;
const SOONEST_AGAIN: Millis = 1000;

/** A share from 0 to 1 out of any key, so that a thousand clients don't all come back at the same moment. */
const shareOf = (key: string): number =>
  [...key].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1000, 7) / 1000;
/** How long to wait after this many tries in vain. Each wait is up to twice the one before, and never over half a minute. */
export const waitBefore = (failures: number, key: string): Millis =>
  Math.round(Math.min(FIRST * 2 ** failures, LONGEST) * (0.5 + shareOf(key) / 2));
/** A line that opens and falls at once, over and over, isn't a good one: only one that stood for a while starts the count again. */
export const failuresAfter = (failures: number, stoodFor: Millis): number => (stoodFor >= STEADY ? 0 : failures + 1);
/** When a message that was one too many goes again. The clock of the server may be behind this one. */
export const againAt = (retryAt: Millis, now: Millis): Millis => Math.max(retryAt, now + SOONEST_AGAIN);
