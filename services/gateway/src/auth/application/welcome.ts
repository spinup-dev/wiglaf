import type { InvitationId, Language, Result, UserId } from '@app/protocol';
import type { Home, Homes, People, Together } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = { readonly people: People; readonly homes: Homes; readonly together: Together };
type Arriving = {
  readonly timeZone: string;
  readonly language: Language;
  readonly invitation?: InvitationId | undefined;
};

/** Sessions.welcome(): gives somebody who has an account the place that signing up makes, or the one that's there already. */
export class Welcome {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run(user: UserId, { timeZone, language, invitation }: Arriving): Promise<Result<Home>> {
    const { people, homes, together } = this.#needs;
    // An invitation is found only by the hash of its token: before its workspace is known, the row rule hides the id.
    if (invitation !== undefined) return refused('EXPIRED', 'an invitation can not be found by its id');
    return together(async () => {
      const person = await people.find(user);
      if (!person) return refused('NOT_FOUND', 'nobody has this id');
      return done(await homes.ownFor({ user, ...person, timeZone, language }));
    });
  }
}
