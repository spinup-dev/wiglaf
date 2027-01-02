import type { Language, UserId } from '@app/protocol';
import type { Note } from '../domain/note.ts';
import { type Paper, thatCount } from '../domain/papers.ts';
import type { Agreements, Invitations, People, Together } from '../domain/ports.ts';

type Needs = {
  readonly people: People;
  readonly agreements: Agreements;
  readonly invitations: Invitations;
  readonly together: Together;
  readonly papers: readonly Paper[];
};

/**
 * Somebody came in by a button that stood beside the papers, or on the page of an invitation. So it's a yes to those papers,
 * and to that invitation, also from a person who was here before. For a new one both are done by now, and nothing happens.
 */
export class KeepNote {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run(user: UserId, note: Note, language: Language): Promise<void> {
    const { people, agreements, invitations, together, papers } = this.#needs;
    const { invitation, timeZone } = note;
    await together(async () => {
      await agreements.add(user, thatCount(papers, note.agreed));
      const person = invitation === undefined ? undefined : await people.find(user);
      if (person && invitation !== undefined)
        await invitations.accept({ user, ...person, timeZone, language }, invitation);
    });
  }
}
