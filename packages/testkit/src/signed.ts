import { argsHash, type Millis } from '../../protocol/src/index.ts';
import { MINUTE, NOW } from './core.ts';

const MARK = 'x-fake-signature';
const TIME = 'x-fake-at';
const OLDEST = 5 * MINUTE;
const sign = (secret: string, at: string, body: string): string => argsHash('fake-signature', '1', [secret, at, body]);

export interface SignedOptions {
  secret: string;
  /** When it was sent. Left out: the minute at which every fake stands. */
  at?: Millis;
  headers?: Readonly<Record<string, string>>;
}

/** A message from outside as its sender signs it: the secret, the time and the whole body. */
export const signedRequest = (path: string, content: unknown, o: SignedOptions): Request => {
  const [body, at] = [JSON.stringify(content), String(o.at ?? NOW)];
  return new Request(`https://app.example.invalid${path}`, {
    method: 'POST',
    headers: { ...o.headers, [TIME]: at, [MARK]: sign(o.secret, at, body) },
    body,
  });
};

/** Reads a copy, so the body is still there for who comes next. */
export const isSigned = async (request: Request, secret: string, now: Millis): Promise<boolean> => {
  const [at, mark] = [request.headers.get(TIME), request.headers.get(MARK)];
  if (!secret || at === null || mark === null) return false;
  const isFresh = Math.abs(now - Number(at)) < OLDEST;
  return isFresh && mark === sign(secret, at, await request.clone().text());
};
