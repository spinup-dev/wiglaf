import type { ApprovalId, Millis } from './ids.ts';

type __ContractImports = "import type { ApprovalId, Millis } from './ids.ts';";

/** Expected failures are values, not exceptions. Throw only for a bug. */
export type Result<T, E extends AppError = AppError> = { ok: true; value: T } | { ok: false; error: E };

/** Every code, with the HTTP status the gateway answers. A screen picks its words from the code. */
export const ERROR_STATUS = {
  BAD_INPUT: 400, NOT_SIGNED_IN: 401,
  NOT_ALLOWED: 403,                                          // the person's role doesn't have this right
  NOT_ALLOWED_HERE: 403,                                     // the right person, but the plan, a workspace rule, the country or this app rules it out
  NOT_FOUND: 404,                                            // also for something that exists and isn't theirs, so nobody learns that it does
  CONFLICT: 409, EXPIRED: 410,
  NEEDS_YES: 202,                                            // not a fault: a card waits, and `approvalId` says which
  APPROVAL_ARGS_MISMATCH: 409, APPROVAL_ALREADY_DECIDED: 409,
  KEY_REUSED: 422,                                           // the same idempotency key with another body
  RATE_LIMITED: 429,
  BUDGET_CAP_REACHED: 402, LIMIT_DAY: 402,                   // the month's (or a task's or a person's) money, and today's
  LIMIT_MESSAGES: 402, LIMIT_SANDBOX: 402, LIMIT_BROWSER: 402, LIMIT_STORAGE: 402, LIMIT_APPS: 402,
  LIMIT_STEPS: 409, LIMIT_TIME: 409,                         // one turn went on for too long
  SSRF_BLOCKED: 403, SLUG_TAKEN: 409, CONNECTION_SIGNED_OUT: 409,
  NO_MODEL_AVAILABLE: 503, PROVIDER_DOWN: 502, STALE_LEASE: 409, UNCLEAR_OUTCOME: 409, INTERNAL: 500,
} as const;
export type ErrorCode = keyof typeof ERROR_STATUS;

export interface AppError {
  code: ErrorCode;
  /** For the log. A screen never shows this, and the API leaves it out. */
  detail: string;
  retryAt?: Millis;
  /** CONFLICT: what is there now. */
  current?: { hash: string; url?: string };
  /** NEEDS_YES: the card that waits. */
  approvalId?: ApprovalId;
  /** CONFLICT on a card that was edited: the new one. */
  replacedBy?: ApprovalId;
  /** BUDGET_CAP_REACHED: whose limit it was. */
  cap?: 'task' | 'person' | 'month' | 'house';
}
