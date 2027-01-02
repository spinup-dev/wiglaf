import type { Result } from '@app/protocol';
import { type Agreed, type Paper, thatCount } from '../domain/papers.ts';
import type { Agreements, SessionStore } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = { readonly sessions: SessionStore; readonly agreements: Agreements; readonly papers: readonly Paper[] };

/**
 * A yes to a new version of the papers, from someone who is in.
 * PROVISIONAL: the owner hasn't settled this address yet. It stands here, in transport/agreements.ts and in one line of transport/routes.ts.
 */
export class Agree {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run(headers: Headers, readYes: () => Promise<Result<readonly Agreed[]>>): Promise<Result<void>> {
    const { sessions, agreements, papers } = this.#needs;
    const person = await sessions.who(headers, { mayRenew: false });
    if (!person) return refused('NOT_SIGNED_IN', 'a yes from nobody');
    const yes = await readYes();
    if (!yes.ok) return yes;
    const counting = thatCount(papers, yes.value);
    if (counting.length === 0 || counting.length < yes.value.length)
      return refused('BAD_INPUT', 'a yes to a version that does not count now');
    await agreements.add(person.id, counting);
    return done(undefined);
  }
}
