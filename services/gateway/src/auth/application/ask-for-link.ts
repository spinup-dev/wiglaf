import type { Language, Mailer, Result } from '@app/protocol';
import type { Note } from '../domain/note.ts';
import type { Together, Tries } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = { readonly tries: Tries; readonly mailer: Mailer; readonly together: Together };
type Asked = { readonly email: string; readonly note: Note; readonly language: Language };
export type MadeLink = { readonly url: string; readonly hash: string };

/**
 * ACC-5 and ACC-6. It never looks whether the address has an account. So a new and a known one get the same answer
 * after the same work, and no clock can tell them apart.
 */
export class AskForLink {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async run({ email, note, language }: Asked, makeLink: () => Promise<Result<MadeLink>>): Promise<Result<void>> {
    const { tries, mailer, together } = this.#needs;
    const made = await together(async () => {
      const fullUntil = await tries.addressFullUntil(email);
      if (fullUntil !== undefined) return refused('RATE_LIMITED', 'ten links in an hour for one address', fullUntil);
      const link = await makeLink();
      if (link.ok) await tries.addLink({ email, linkHash: link.value.hash, note });
      return link;
    });
    if (!made.ok) return made;
    // Only now, when it's saved and no connection is held.
    const { url, hash } = made.value;
    const mail = {
      to: email,
      template: 'sign_in',
      language,
      values: { link: url },
      dedupeKey: `sign_in:${hash}`,
    } as const;
    const sent = await mailer.send(mail);
    return sent.ok ? done(undefined) : sent;
  }
}
