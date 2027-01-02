import type { Result } from '@app/protocol';
import type { Together, Tries } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

/** in: the person is signed in now. wrong: a guess, a used link or a strange passkey. stopped: anything else, which counts against nobody. */
export type Outcome<T> = { readonly was: 'in' | 'wrong' | 'stopped'; readonly answer: T };
type Needs = { readonly tries: Tries; readonly together: Together };
type Try<T> = { readonly network: string; readonly linkHash?: string; readonly open: () => Promise<Outcome<T>> };

/** ACC-6: a link or a passkey that wants to let someone in. After ten wrong ones also the right one waits, or a guesser would notice it. */
export class ComeIn {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run<T>({ network, linkHash, open }: Try<T>): Promise<Result<T>> {
    const { tries, together } = this.#needs;
    const tried = await together(async () => {
      const fullUntil = await tries.networkFullUntil(network);
      if (fullUntil !== undefined) return refused('RATE_LIMITED', 'ten wrong tries in an hour', fullUntil);
      const outcome = await open();
      if (outcome.was === 'in' && linkHash !== undefined) await tries.forgetLink(linkHash);
      return done(outcome);
    });
    if (!tried.ok) return tried;
    if (tried.value.was === 'wrong') await tries.addWrong(network);
    return done(tried.value.answer);
  }
}
