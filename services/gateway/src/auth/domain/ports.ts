import type { AgentId, DeviceId, Language, Me, Millis, UserId, WorkspaceId } from '@app/protocol';
import type { Note } from './note.ts';
import type { Agreed } from './papers.ts';

/** Everything that the work saves is saved in one go, or none of it is. */
export type Together = <T>(work: () => Promise<T>) => Promise<T>;

export type Arrival = {
  readonly email: string;
  readonly name: string;
  readonly imageUrl: string | null;
  /** Somebody proved that they read the mail of this address: they opened our link, or Google or Apple says so. */
  readonly isConfirmed: boolean;
};

export interface People {
  /** Two sign-ups with one address in the same moment: the second one waits, and gets the person that the first one made. */
  add(arrival: Arrival): Promise<{ id: UserId; isNew: boolean }>;
  find(user: UserId): Promise<{ email: string; name: string } | undefined>;
}

export interface Agreements {
  of(user: UserId): Promise<readonly Agreed[]>;
  /** A yes that's there already stays as it was. */
  add(user: UserId, agreed: readonly Agreed[]): Promise<void>;
}

export type Home = { readonly ws: WorkspaceId; readonly agent?: AgentId };
export type Settling = {
  readonly user: UserId;
  readonly email: string;
  readonly name: string;
  readonly timeZone: string;
  readonly language: Language;
};
export type Place = Me['workspaces'][number];

export interface Homes {
  /** A workspace of their own, with all that belongs to it. Who is in one already gets that one. */
  ownFor(who: Settling): Promise<Home>;
  /** Their place in the workspace that invited them. Undefined when the invitation isn't for this address, was used or ran out. */
  invitedFor(who: Settling, invitationHash: string): Promise<Home | undefined>;
  /** Where they are, the oldest first. */
  placesOf(user: UserId): Promise<readonly Place[]>;
  languageIn(ws: WorkspaceId, user: UserId): Promise<Language>;
}

/** A link that was asked for, until it's used or an hour has gone by. */
export type AskedLink = { readonly email: string; readonly linkHash: string; readonly note: Note };

export interface Tries {
  /** When the next try is allowed, if now is too early. Two that ask for one address in the same moment are counted one after the other. */
  addressFullUntil(email: string): Promise<Millis | undefined>;
  networkFullUntil(network: string): Promise<Millis | undefined>;
  addLink(asked: AskedLink): Promise<void>;
  noteOf(linkHash: string): Promise<Note | undefined>;
  /** The link let its person in, so it was no wrong try. */
  forgetLink(linkHash: string): Promise<void>;
  addWrong(network: string): Promise<void>;
}

export type SignedIn = {
  readonly id: UserId;
  readonly name: string;
  readonly email: string;
  readonly imageUrl?: string;
  /** Set-Cookie lines, when the session was made longer. */
  readonly cookies: readonly string[];
};

export interface SessionStore {
  /** Undefined when nobody is signed in. Asked each time, and never remembered: that's how an ended session stops at once. */
  who(headers: Headers, o: { mayRenew: boolean }): Promise<SignedIn | undefined>;
  end(user: UserId, which: DeviceId | 'all'): Promise<void>;
}
