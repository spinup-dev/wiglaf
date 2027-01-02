import type { Language, Result, UserId } from '@app/protocol';
import type { Note } from '../domain/note.ts';
import { type Paper, stillDue, thatCount } from '../domain/papers.ts';
import { nameFor } from '../domain/person.ts';
import type { Agreements, Arrival, Homes, Invitations, People, Together } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = {
  readonly people: People;
  readonly agreements: Agreements;
  readonly homes: Homes;
  readonly invitations: Invitations;
  readonly together: Together;
  readonly papers: readonly Paper[];
};

/** SGN-1 and SGN-2: a new address becomes a person with everything that belongs to one, or nothing is made. */
export class SignUp {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run(arrival: Arrival, note: Note | undefined, language: Language): Promise<Result<UserId>> {
    const { papers, together } = this.#needs;
    if (!arrival.isConfirmed) return refused('NOT_ALLOWED_HERE', 'nobody confirmed this address');
    if (!note || stillDue(papers, note.agreed).length > 0)
      return refused('BAD_INPUT', 'no yes to the papers that count now');
    return together(() => this.#make({ ...arrival, name: nameFor(arrival.name, arrival.email) }, note, language));
  }

  async #make(arrival: Arrival, note: Note, language: Language): Promise<Result<UserId>> {
    const { people, agreements, homes, invitations, papers } = this.#needs;
    const { id, isNew } = await people.add(arrival);
    if (!isNew) return done(id);
    await agreements.add(id, thatCount(papers, note.agreed));
    const who = { user: id, email: arrival.email, name: arrival.name, timeZone: note.timeZone, language };
    // Someone whose invitation doesn't count any more still said yes to the papers, and gets a place of their own.
    const invited = note.invitation === undefined ? undefined : await invitations.accept(who, note.invitation);
    if (!invited) await homes.ownFor(who);
    return done(id);
  }
}
