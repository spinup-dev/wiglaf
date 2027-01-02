import { createHash, createHmac, randomBytes } from 'node:crypto';

/** What the database keeps in place of an address, a network, a link or a token. Without SESSION_SECRET nobody can try out which it was. */
export const createSealer =
  (secret: string) =>
  (what: 'address' | 'network' | 'link' | 'session' | 'press', ...parts: readonly string[]): string =>
    createHmac('sha256', secret)
      .update(JSON.stringify([what, ...parts]))
      .digest('hex');
export type Seal = ReturnType<typeof createSealer>;

/** As contracts/postgres keeps it: `invitations.token_hash` is the plain SHA-256. */
export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

export const newSecret = (): string => randomBytes(32).toString('base64url');
export const newTraceId = (): string => randomBytes(16).toString('hex');
