// The headers that stand on every answer of the API, right or refused.
const ALWAYS: Readonly<Record<string, string>> = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
};
/** A route may say something of its own here, and nothing milder. */
const UNLESS_SAID: Readonly<Record<string, string>> = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
};

export const secured = (answer: Response): Response => {
  for (const [name, value] of Object.entries(ALWAYS)) answer.headers.set(name, value);
  for (const [name, value] of Object.entries(UNLESS_SAID)) {
    if (!answer.headers.has(name)) answer.headers.set(name, value);
  }
  return answer;
};
