// The same key does the work once, for what no actor remembers by itself.
import type { Sha256, UserId, WorkspaceId } from '@app/protocol';
import type { Journal, Trail } from './journal.ts';
import { type Answer, no, ok } from './refusals.ts';

/** One row of `idempotency_keys` in contracts/postgres. */
interface KeyRow {
  ws: WorkspaceId;
  user: UserId;
  key: string;
  requestHash: Sha256;
}
export interface KeptAnswer {
  status: number;
  body: unknown;
}
export interface KeptKeys {
  /** INSERT ... ON CONFLICT DO NOTHING. 'mine': this request came first, and ends with finish() or forget().
   *  'taken': someone was first, with this hash. `answer()` waits until they're done, and gives null when they forgot it. */
  claim(
    row: KeyRow,
  ): Promise<{ kind: 'mine' } | { kind: 'taken'; requestHash: Sha256; answer(): Promise<KeptAnswer | null> }>;
  finish(row: KeyRow, answer: KeptAnswer): Promise<void>;
  forget(row: KeyRow): Promise<void>;
}

type Work = () => Promise<Answer<KeptAnswer>>;

/** Each time round, one who was first gave up. More than this, and the store itself is at fault. */
const MOST_ROUNDS = 100;

export class Once {
  readonly #keys: KeptKeys;
  readonly #journal: Journal;

  constructor(keys: KeptKeys, journal: Journal) {
    this.#keys = keys;
    this.#journal = journal;
  }

  /** What `work` gives is kept for the copies, so nothing secret may be in it. What failed isn't kept. */
  async run(row: KeyRow, trail: Trail, work: Work): Promise<Answer<KeptAnswer>> {
    for (let round = 0; round < MOST_ROUNDS; round++) {
      const claimed = await this.#keys.claim(row);
      if (claimed.kind === 'mine') return this.#first(row, trail, work);
      if (claimed.requestHash !== row.requestHash) return no('KEY_REUSED', 'the key was for something else');
      const kept = await claimed.answer();
      if (kept) return ok(kept);
    }
    return no('INTERNAL', 'the kept keys give neither a turn nor an answer');
  }

  async #first(row: KeyRow, trail: Trail, work: Work): Promise<Answer<KeptAnswer>> {
    try {
      const answer = await work();
      // It's done by now. When only the note about it fails, the person still hears that it's done.
      if (answer.ok) await this.#noted(trail, this.#keys.finish(row, answer.value));
      else await this.#noted(trail, this.#keys.forget(row));
      return answer;
    } catch (why) {
      await this.#noted(trail, this.#keys.forget(row));
      throw why;
    }
  }

  async #noted(trail: Trail, note: Promise<void>): Promise<void> {
    try {
      await note;
    } catch (why) {
      this.#journal.broke(trail, why);
    }
  }
}
