import { type ApprovalId, canonicalize, type Result } from '../../protocol/src/index.ts';
import { fail, ok } from './core.ts';

/** The same key does the work once and gives the same answer. With another input it's refused. */
export class Once<A> {
  readonly #done = new Map<string, { act: string; answer: A }>();

  run(key: string, act: unknown, work: () => A): Result<A> {
    const text = canonicalize(act);
    const before = this.#done.get(key);
    if (before) return before.act === text ? ok(before.answer) : fail('KEY_REUSED', `${key} was for something else`);
    const answer = work();
    this.#done.set(key, { act: text, answer });
    return ok(answer);
  }
}

/** A yes is for one act. 'again': the same act asked with the same yes, so nothing is done a second time. */
export class YesOnce {
  readonly #used = new Map<ApprovalId, string>();

  claim(yes: ApprovalId, act: unknown): Result<'first' | 'again'> {
    const text = canonicalize(act);
    const before = this.#used.get(yes);
    if (before !== undefined && before !== text) return fail('APPROVAL_ARGS_MISMATCH', 'the yes was for another act');
    this.#used.set(yes, text);
    return ok(before === undefined ? 'first' : 'again');
  }
}
