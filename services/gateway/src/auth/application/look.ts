import type { Caller, Me, Result, WorkspaceId } from '@app/protocol';
import { type Paper, stillDue } from '../domain/papers.ts';
import { FIRST_LANGUAGE } from '../domain/person.ts';
import type { Agreements, Homes, SessionStore, SignedIn } from '../domain/ports.ts';
import { done, refused } from '../domain/refusal.ts';

type Needs = {
  readonly sessions: SessionStore;
  readonly homes: Homes;
  readonly agreements: Agreements;
  readonly papers: readonly Paper[];
  readonly newTraceId: () => string;
};
export type Asking = { readonly headers: Headers; readonly via: Caller['via'] };

const NOBODY = refused('NOT_SIGNED_IN', 'no session, or one that ended');

/** Who is there, for a screen and for the rest of the program. */
export class Look {
  readonly #needs: Needs;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async me({ headers }: Asking): Promise<Result<{ me: Me; cookies: readonly string[] }>> {
    const { sessions, homes, agreements, papers } = this.#needs;
    const person = await sessions.who(headers, { mayRenew: true });
    if (!person) return NOBODY;
    const workspaces = await homes.placesOf(person.id);
    const [first] = workspaces;
    const me: Me = {
      ...this.#card(person),
      language: first ? (await homes.readerIn(first.id, person.id)).language : FIRST_LANGUAGE,
      workspaces,
      mustAgree: stillDue(papers, await agreements.of(person.id)),
    };
    return done({ me, cookies: person.cookies });
  }

  /** Without a workspace it's the one they have been in the longest. One that isn't there and one that isn't theirs give the same. */
  async caller({ headers, via }: Asking, ws?: WorkspaceId): Promise<Result<Caller>> {
    const { sessions, homes, newTraceId } = this.#needs;
    const person = await sessions.who(headers, { mayRenew: false });
    if (!person) return NOBODY;
    const places = await homes.placesOf(person.id);
    const place = ws === undefined ? places[0] : places.find(({ id }) => id === ws);
    if (!place) return refused('NOT_FOUND', 'not a workspace of theirs');
    const { id: onBehalfOf } = person;
    const by = { kind: 'person', id: onBehalfOf } as const;
    return done({ workspaceId: place.id, by, onBehalfOf, role: place.role, via, traceId: newTraceId() });
  }

  #card({ id, name, email, imageUrl }: SignedIn): Pick<Me, 'id' | 'name' | 'email' | 'imageUrl'> {
    return { id, name, email, ...(imageUrl === undefined ? {} : { imageUrl }) };
  }
}
