// What K03 builds in services/gateway/src/auth, as its tests call it. Where the spec and contracts/ name something, the tests
// use that name. What they leave open is settled here and nowhere else. Everything else in the folder is the builder's own.
//
// createSessions(needs: Needs): Gateway
//   The three functions of `Sessions` in contracts/protocol/services.ts, and one more:
//   fetch(request)   answers the gateway's own addresses for coming in. They're whole addresses, such as https://wiglaf.example/api/v1/me.
//     /api/auth/*               Better Auth's own routes, at Better Auth's own addresses (ways.ts has each one that is used)
//     GET  /api/v1/me           200 with a `Me` of client.ts as the body, or 401 with the code NOT_SIGNED_IN
//     POST /api/v1/me/agreements  { agreed: Agreed[] }, with an Idempotency-Key: 2xx. A yes to a new version, from someone who is in
//   A refused one has the body { error: AppError without detail }, as everywhere in the API, and the status of ERROR_STATUS.
//
// What a browser tells about itself before it signs up is a `Note`. Better Auth has one place for such a thing in each way in, and
// it goes there: `metadata` of /sign-in/magic-link, and `additionalData` of /sign-in/social. The language is the Accept-Language header.
//
// The mail is the template `sign_in`, and one of its `values` is the whole link. Opening that link with GET finishes the sign-in.
// The phone sends the same token that a browser has in its cookie, as `Authorization: Bearer <token>`.
// The network of a request is the address in X-Forwarded-For. Caddy stands in front and sets it, so nobody outside can choose it.
// `which` in end() is the id of a row in auth_sessions. An invitation's `token_hash` is the SHA-256 of its token.
//
// A wrong try (ACC-6) is, for a network: a link or a passkey that doesn't let anyone in. For an address: a link that was asked for
// and not used. A right one is never counted, or an office of 30 behind one network couldn't come in (ABU-3).
//
// Nothing here asks for a first sign-up by passkey. A passkey brings no address that anyone confirmed, and the plan has to say
// where it comes from. So the tests make a passkey while the person is in, and come back with it.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Me } from '../../../contracts/protocol/client.ts';
import type { Clock, Mailer } from '../../../contracts/protocol/ports.ts';
import type { Sessions } from '../../../contracts/protocol/services.ts';
import { type Db, HERE } from '../F03/built.ts';

/** One of our own papers in the version that counts now. The same shape as in `Me`. */
export type Paper = Me['mustAgree'][number];
export type Agreed = Pick<Paper, 'document' | 'version'>;

export type Note = {
  /** The papers that stood beside the button, and that the person said yes to by pressing it. */
  agreed: readonly Agreed[];
  timeZone: string;
  /** The token of /join/:token, when they came from an invitation. */
  invitation?: string;
};

/** Google and Apple are both found by their issuer: `${issuer}/.well-known/openid-configuration` has every other address. */
export type SignInApp = { issuer: string; clientId: string; clientSecret: string };

export type Needs = {
  /** packages/db. Accounts and sessions go through withSignIn. */
  db: Db;
  mailer: Mailer;
  /** In the tests Date stands still at the same moment, because Better Auth reads that one. Postgres's now() goes on. */
  clock: Clock;
  /** https://APP_DOMAIN. No other address may start or finish a sign-in. */
  appUrl: string;
  /** SESSION_SECRET */
  secret: string;
  google: SignInApp;
  apple: SignInApp;
  /** What a person has to have agreed to. A new version comes with a new start of the program. */
  papers: readonly Paper[];
};

export type Gateway = Sessions & { fetch: (request: Request) => Promise<Response> };

const DOOR = 'services/gateway/src/auth/index.ts';
const notBuilt = (what: string): Error => new Error(`not built: K03. ${what}`);

/** Says "not built" before any test starts a database. F02's first index.ts says it itself. */
export const openAuth = async (): Promise<(needs: Needs) => Gateway> => {
  const path = join(HERE, DOOR);
  if (!existsSync(path)) throw notBuilt(`There is no ${DOOR}`);
  if (readFileSync(path, 'utf8').includes('not built: K03')) throw notBuilt(`${DOOR} is still the first one`);
  const door = (await import(/* @vite-ignore */ pathToFileURL(path).href)) as {
    createSessions?: (needs: Needs) => Partial<Gateway>;
  };
  const create = door.createSessions;
  if (typeof create !== 'function') throw notBuilt(`${DOOR} gives no createSessions`);
  return (needs) => {
    const gateway = create(needs);
    if (typeof gateway.fetch !== 'function') throw notBuilt('createSessions() gives no fetch(request)');
    return gateway as Gateway;
  };
};
