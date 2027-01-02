import { type AppError, ERROR_STATUS, type ErrorCode } from '@app/protocol';

// An answer here is for one person and may hold a link's token in its address. So nothing keeps it, and no other page is told.
const SAFE = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

export const withCookies = (answer: Response, cookies: readonly string[]): Response => {
  for (const cookie of cookies) answer.headers.append('set-cookie', cookie);
  return answer;
};

export const json = (body: unknown, status = 200, more: Readonly<Record<string, string>> = {}): Response =>
  Response.json(body, { status, headers: { ...SAFE, ...more } });

/** Everywhere the same: the code, and never the detail. */
export const refusal = ({ code, retryAt }: Pick<AppError, 'code' | 'retryAt'>, now: number): Response => {
  const later = retryAt === undefined ? {} : { 'retry-after': String(Math.max(1, Math.ceil((retryAt - now) / 1000))) };
  return json({ error: { code, ...(retryAt === undefined ? {} : { retryAt }) } }, ERROR_STATUS[code], later);
};

const CODE_OF_STATUS: Readonly<Record<number, ErrorCode>> = {
  ...{ 400: 'BAD_INPUT', 401: 'NOT_SIGNED_IN', 403: 'NOT_ALLOWED_HERE', 404: 'NOT_FOUND', 405: 'NOT_FOUND' },
  ...{ 409: 'CONFLICT', 410: 'EXPIRED', 413: 'BAD_INPUT', 415: 'BAD_INPUT', 422: 'BAD_INPUT', 429: 'RATE_LIMITED' },
};
export const codeOf = (answer: Response): ErrorCode => CODE_OF_STATUS[answer.status] ?? 'INTERNAL';

/** Better Auth's own words for what went wrong on the way back to a page. What isn't here is INTERNAL. */
const CODE_OF_WORD = new Map<string, ErrorCode>(
  Object.entries({
    ...{ INVALID_TOKEN: 'EXPIRED', state_mismatch: 'EXPIRED', state_not_found: 'EXPIRED', state_invalid: 'EXPIRED' },
    ...{ access_denied: 'NOT_SIGNED_IN', user_cancelled_authorize: 'NOT_SIGNED_IN' },
    ...{ invalid_code: 'PROVIDER_DOWN', unable_to_get_user_info: 'PROVIDER_DOWN', email_not_found: 'BAD_INPUT' },
    account_not_linked: 'NOT_ALLOWED_HERE',
  }),
);
const isCode = (word: string): word is ErrorCode => Object.hasOwn(ERROR_STATUS, word);

/** Stands before a page of ours that was named without its host. */
const HERE = 'https://here.invalid';
const isRedirect = (answer: Response): boolean => answer.status >= 300 && answer.status < 400;
/** Why a page is opened with a fault, in Better Auth's word. */
export const wordOf = (answer: Response): string | null => {
  const to = answer.headers.get('location');
  return isRedirect(answer) && to !== null ? new URL(to, HERE).searchParams.get('error') : null;
};

/** A page gets our code as `?error=`, and no sentence that somebody else wrote. */
const withOurCode = (to: string, word: string): string => {
  const url = new URL(to, HERE);
  url.searchParams.delete('error_description');
  url.searchParams.set('error', isCode(word) ? word : (CODE_OF_WORD.get(word) ?? 'INTERNAL'));
  return url.origin === HERE ? `${url.pathname}${url.search}` : url.href;
};

/** What Better Auth answered, in our own words: our codes in place of its faults, and nothing that says more than it should. */
export const inOurWords = (answer: Response, now: number): Response => {
  if (answer.status >= 400) return refusal({ code: codeOf(answer) }, now);
  const headers = new Headers(answer.headers);
  for (const [name, value] of Object.entries(SAFE)) headers.set(name, value);
  const word = wordOf(answer);
  const to = headers.get('location');
  if (word !== null && to !== null) headers.set('location', withOurCode(to, word));
  return new Response(answer.body, { status: answer.status, headers });
};

export const toPage = (address: string): Response =>
  new Response(null, { status: 302, headers: { ...SAFE, location: address } });
