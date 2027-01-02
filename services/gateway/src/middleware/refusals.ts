// What the API says when it doesn't do a thing: a code of errors.ts and what the person needs, never the detail.
import { type AppError, ERROR_STATUS, type ErrorCode, type Result } from '@app/protocol';

/** errors.ts has no code for "too big" and "the wrong type", so these two bring their own status with BAD_INPUT. */
export type Refusal = AppError & { readonly status?: 413 | 415 };
export type Answer<T> = Result<T, Refusal>;

export const ok = <T>(value: T): Answer<T> => ({ ok: true, value });
export const no = (code: ErrorCode, detail: string): Answer<never> => ({ ok: false, error: { code, detail } });
export const badInput = (detail: string): Answer<never> => no('BAD_INPUT', detail);
export const tooBig = (): Answer<never> => ({
  ok: false,
  error: { code: 'BAD_INPUT', detail: 'over the size that goes in', status: 413 },
});
export const wrongType = (detail: string): Answer<never> => ({
  ok: false,
  error: { code: 'BAD_INPUT', detail, status: 415 },
});

/** Each field is named here, so that a new one never gets out by itself. */
const sayable = ({ code, retryAt, current, approvalId, replacedBy, cap }: AppError): object => ({
  code,
  ...(retryAt !== undefined && { retryAt }),
  ...(current && { current: { hash: current.hash, ...(current.url !== undefined && { url: current.url }) } }),
  ...(approvalId !== undefined && { approvalId }),
  ...(replacedBy !== undefined && { replacedBy }),
  ...(cap !== undefined && { cap }),
});

const isKnown = ({ code, approvalId }: AppError): boolean =>
  Object.hasOwn(ERROR_STATUS, code) && (code !== 'NEEDS_YES' || approvalId !== undefined);
export const statusOf = (error: Refusal): number =>
  isKnown(error) ? (error.status ?? ERROR_STATUS[error.code]) : ERROR_STATUS.INTERNAL;

export const refusalOf = (error: Refusal): Response => {
  const status = statusOf(error);
  if (!isKnown(error)) return Response.json({ error: { code: 'INTERNAL' } }, { status });
  // Not a fault: the card waits, and the answer is the same as for a command that waits.
  if (error.code === 'NEEDS_YES') return Response.json({ approvalId: error.approvalId }, { status });
  return Response.json({ error: sayable(error) }, { status });
};
