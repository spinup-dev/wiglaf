// Reading what comes in. It's measured on the way, and nothing is believed about its length.
import numbers from './limits.json' with { type: 'json' };
import { type Answer, badInput, ok, tooBig } from './refusals.ts';

const DEEPEST = 100;
const IS_JSON = /^application\/json\s*(;|$)/i;

const readAll = async (reader: ReadableStreamDefaultReader<Uint8Array>, most: number): Promise<Uint8Array | null> => {
  const pieces: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(pieces);
    size += value.length;
    if (size > most) return null;
    pieces.push(value);
  }
};

/** The whole body, or a no as soon as it's too long. The rest then stays with the one who sends it. */
const readUpTo = async (request: Request, most: number): Promise<Answer<Uint8Array>> => {
  if (Number(request.headers.get('content-length') ?? 0) > most) return tooBig();
  if (!request.body) return ok(new Uint8Array());
  const reader = request.body.getReader();
  try {
    const whole = await readAll(reader, most);
    if (whole) return ok(whole);
  } catch {
    return badInput('the body broke off');
  }
  // Nobody waits for the other side to stop, and it may have gone already.
  reader.cancel().catch(() => undefined);
  return tooBig();
};
export const readFile = (request: Request): Promise<Answer<Uint8Array>> => readUpTo(request, numbers.sizes.uploadBytes);

/** Can everyone behind us write it down again? Half a letter pair, a number without end and a very deep list can't be. */
const isWritable = (value: unknown, deep = 0): boolean => {
  if (typeof value === 'string') return value.isWellFormed();
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || value === null) return true;
  if (deep >= DEEPEST) return false;
  return Object.entries(value).every(([name, inner]) => name.isWellFormed() && isWritable(inner, deep + 1));
};

/** The words of a parser's error repeat the body, so they go nowhere. */
const parsed = (bytes: Uint8Array): Answer<unknown> => {
  try {
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return isWritable(value) ? ok(value) : badInput('the JSON holds something that cannot be passed on');
  } catch {
    return badInput('the body is no JSON');
  }
};
export const readJson = async (request: Request): Promise<Answer<unknown>> => {
  if (!IS_JSON.test(request.headers.get('content-type') ?? '')) return badInput('the body is not sent as JSON');
  const bytes = await readUpTo(request, numbers.sizes.jsonBytes);
  return bytes.ok ? parsed(bytes.value) : bytes;
};
