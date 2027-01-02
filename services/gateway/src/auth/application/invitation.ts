import type { InvitationLook, Result } from '@app/protocol';
import { FALLBACK_ZONE } from '../domain/note.ts';
import { FIRST_LANGUAGE } from '../domain/person.ts';
import type { Homes, Invitations, Presses, Reader, SessionStore, SignedIn, Together } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = {
  readonly sessions: SessionStore;
  readonly homes: Homes;
  readonly invitations: Invitations;
  readonly presses: Presses;
  readonly together: Together;
};
export type Press = { readonly hash: string; readonly key: string; readonly answer: 'accept' | 'decline' };

const OVER = refused('EXPIRED', 'this invitation was used, ran out or was never there');

/** Who invites and into what, and the answer. Only its token is needed to look and to say no. Saying yes takes the person it's for. */
export class AnswerInvitation {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async look(hash: string): Promise<Result<InvitationLook>> {
    const invitation = await this.#needs.invitations.look(hash);
    return invitation ? done(invitation) : OVER;
  }

  async run(headers: Headers, press: Press): Promise<Result<void>> {
    const { together, presses } = this.#needs;
    const { hash, key, answer } = press;
    const settle = answer === 'accept' ? await this.#accept(headers, hash) : done(() => this.#decline(hash));
    if (!settle.ok) return settle;
    const id = JSON.stringify([hash, key]);
    return together(async () => {
      const before = await this.#kept(id, answer);
      if (before) return before;
      const settled = await settle.value();
      // Two copies of one press: the second waited until the first was saved, and says the same.
      if (!settled.ok) return (await this.#kept(id, answer)) ?? settled;
      await presses.keep(id, answer);
      return settled;
    });
  }

  async #kept(id: string, answer: Press['answer']): Promise<Result<void> | undefined> {
    const kept = await this.#needs.presses.find(id);
    if (kept === undefined) return undefined;
    return kept === answer ? done(undefined) : refused('KEY_REUSED', 'another answer under the same key');
  }

  async #accept(headers: Headers, hash: string): Promise<Result<() => Promise<Result<void>>>> {
    const { sessions, invitations } = this.#needs;
    const person = await sessions.who(headers, { mayRenew: false });
    if (!person) return refused('NOT_SIGNED_IN', 'nobody is there to join');
    const reader = await this.#readerOf(person);
    return done(async () => {
      const invitation = await invitations.look(hash);
      if (!invitation) return OVER;
      if (invitation.email !== person.email) return refused('NOT_ALLOWED_HERE', 'an invitation for another address');
      const { id: user, email, name } = person;
      return (await invitations.accept({ user, email, name, ...reader }, hash)) ? done(undefined) : OVER;
    });
  }

  async #decline(hash: string): Promise<Result<void>> {
    return (await this.#needs.invitations.decline(hash)) ? done(undefined) : OVER;
  }

  /** In a new workspace they read as they do in the one they have been in the longest. */
  async #readerOf({ id }: SignedIn): Promise<Reader> {
    const [first] = await this.#needs.homes.placesOf(id);
    return first ? this.#needs.homes.readerIn(first.id, id) : { language: FIRST_LANGUAGE, timeZone: FALLBACK_ZONE };
  }
}
