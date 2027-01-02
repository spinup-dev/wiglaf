// A change that no actor remembers: its key is kept in the database, with a hash of everything that came in.
import { createHash } from 'node:crypto';
import { canonicalize, type Sha256 } from '@app/protocol';
import type { Asked, Entrance, Visit } from './entrance.ts';
import type { KeptAnswer, Once } from './once.ts';
import type { Answer } from './refusals.ts';
import type { Turnstile } from './turnstile.ts';

/** What the routes that take a whole file share. */
export interface FileParts {
  readonly entrance: Entrance;
  readonly once: Once;
  readonly turnstile: Turnstile;
}

export const sha256 = (content: string | Uint8Array): Sha256 => createHash('sha256').update(content).digest('hex');

/** `content` is all that makes this request what it is. The same key with other content is refused. */
export const keptOnce = (
  once: Once,
  { trail }: Visit,
  { caller, key, content }: Pick<Asked<unknown>, 'caller' | 'key'> & { content: readonly string[] },
  work: () => Promise<Answer<KeptAnswer>>,
): Promise<Answer<KeptAnswer>> => {
  const requestHash = sha256(canonicalize([trail.route, ...content]));
  return once.run({ ws: caller.workspaceId, user: caller.onBehalfOf, key, requestHash }, trail, work);
};
