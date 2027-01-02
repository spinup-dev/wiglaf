import type { Clock, Result } from '@app/protocol';
import type { AskForLink, MadeLink } from '../application/ask-for-link.ts';
import type { ComeIn, Outcome } from '../application/come-in.ts';
import type { Note } from '../domain/note.ts';
import { done, refused } from '../domain/refusal.ts';
import { codeOf, inOurWords, json, refusal, withCookies, wordOf } from './answers.ts';
import type { Asked } from './asking.ts';
import { linkBody, providerBody, readBody } from './body.ts';

type Visit = {
  readonly browser: string;
  readonly language: Asked['language'];
  readonly note?: Note | undefined;
  readonly onLink?: (link: { url: string; token: string }) => void;
};
type Needs = {
  readonly askForLink: AskForLink;
  readonly comeIn: ComeIn;
  readonly clock: Clock;
  /** Better Auth, during one visit. */
  readonly handle: (request: Request, visit: Visit) => Promise<Response>;
  readonly hashOfLink: (browser: string, token: string) => string;
  readonly noteOf: (linkHash: string) => Promise<Note | undefined>;
  readonly hashOfInvitation: (token: string) => string;
  readonly networkOf: (request: Request) => string;
  readonly newBrowser: () => string;
  readonly cookies: { readonly session: string; readonly browser: string };
};

// As long as its link counts as a try. It says nothing about who it is, and is gone an hour after the last link.
const BROWSER_COOKIE = 'Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax';

/** From here on an invitation is only its hash. */
const sealed = (note: Note, { hashOfInvitation }: Needs): Note =>
  note.invitation === undefined ? note : { ...note, invitation: hashOfInvitation(note.invitation) };

const withBody = ({ request, headers }: Asked, body?: unknown): Request => {
  const sent = new Headers(headers);
  sent.delete('content-length');
  const { url, method } = request;
  return new Request(url, {
    ...{ method, headers: sent },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
};
const visitOf = ({ browser = '', language }: Asked): Visit => ({ browser, language });

const isIn = (answer: Response, { cookies }: Needs): boolean =>
  answer.headers.getSetCookie().some((line) => line.startsWith(`${cookies.session}=`) && !/;\s*max-age=0/i.test(line));

/** A fault of ours isn't a wrong try. Thrown, it also takes back what was saved so far, so the link is still good. */
const assertOurs = (answer: Response): void => {
  if (answer.status >= 500) throw new Error('Better Auth could not finish this sign-in.');
};

/** POST /api/auth/sign-in/magic-link */
export const answerAskForLink =
  (needs: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const body = await readBody(asked.request, linkBody);
    if (!body.ok) return refusal(body.error, needs.clock.now());
    const { metadata, ...rest } = body.value;
    const browser = asked.browser || needs.newBrowser();
    const makeLink = async (): Promise<Result<MadeLink>> => {
      const made: { url: string; token: string }[] = [];
      const visit = {
        browser,
        language: asked.language,
        onLink: (link: { url: string; token: string }) => made.push(link),
      };
      const answer = await needs.handle(withBody(asked, rest), visit);
      assertOurs(answer);
      const [link] = made;
      if (!answer.ok || !link) return refused(codeOf(answer), 'Better Auth made no link');
      return done({ url: link.url, hash: needs.hashOfLink(browser, link.token) });
    };
    const note = sealed(metadata, needs);
    const sent = await needs.askForLink.run({ email: rest.email, note, language: asked.language }, makeLink);
    if (!sent.ok) return refusal(sent.error, needs.clock.now());
    return withCookies(json({ status: true }), [`${needs.cookies.browser}=${browser}; ${BROWSER_COOKIE}`]);
  };

/** GET /api/auth/magic-link/verify, the link in the mail */
export const answerOpenLink =
  (needs: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const visit = visitOf(asked);
    const linkHash = needs.hashOfLink(visit.browser, new URL(asked.request.url).searchParams.get('token') ?? '');
    const open = async (): Promise<Outcome<Response>> => {
      const answer = await needs.handle(withBody(asked), { ...visit, note: await needs.noteOf(linkHash) });
      assertOurs(answer);
      if (isIn(answer, needs)) return { was: 'in', answer };
      return { was: wordOf(answer) === 'INVALID_TOKEN' ? 'wrong' : 'stopped', answer };
    };
    const came = await needs.comeIn.run({ network: needs.networkOf(asked.request), linkHash, open });
    return came.ok ? inOurWords(came.value, needs.clock.now()) : refusal(came.error, needs.clock.now());
  };

/** POST /api/auth/passkey/verify-authentication. Each wrong one gets the same answer, so nobody learns which passkeys there are. */
export const answerPasskey =
  (needs: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const body: unknown = await asked.request.json().catch(() => ({}));
    const open = async (): Promise<Outcome<Response>> => {
      const answer = await needs.handle(withBody(asked, body), visitOf(asked));
      assertOurs(answer);
      return { was: isIn(answer, needs) ? 'in' : 'wrong', answer };
    };
    const came = await needs.comeIn.run({ network: needs.networkOf(asked.request), open });
    if (!came.ok) return refusal(came.error, needs.clock.now());
    return came.value.ok
      ? inOurWords(came.value, needs.clock.now())
      : refusal({ code: 'NOT_SIGNED_IN' }, needs.clock.now());
  };

/** POST /api/auth/sign-in/social */
export const answerProvider =
  (needs: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const body = await readBody(asked.request, providerBody);
    if (!body.ok) return refusal(body.error, needs.clock.now());
    const sent = { ...body.value, additionalData: sealed(body.value.additionalData, needs) };
    const answer = await needs.handle(withBody(asked, sent), visitOf(asked));
    // There are only these two. When Better Auth doesn't know one, it couldn't reach it.
    const isDown = answer.status === 404;
    return isDown ? refusal({ code: 'PROVIDER_DOWN' }, needs.clock.now()) : inOurWords(answer, needs.clock.now());
  };

/** What Better Auth does by itself: the way back from Google and Apple, a person's own passkeys, and signing out. */
export const answerAsIs =
  (needs: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const { url, method, body } = asked.request;
    const passed = new Request(url, { method, headers: asked.headers, ...(body ? { body, duplex: 'half' } : {}) });
    return inOurWords(await needs.handle(passed, visitOf(asked)), needs.clock.now());
  };
