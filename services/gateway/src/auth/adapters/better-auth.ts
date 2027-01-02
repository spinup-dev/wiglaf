import { brand } from '@app/brand';
import type { Result, UserId } from '@app/protocol';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { APIError, getOAuthState } from 'better-auth/api';
import { type GenericOAuthConfig, genericOAuth, magicLink } from 'better-auth/plugins';
import { type Note, noteSchema } from '../domain/note.ts';
import { FIRST_LANGUAGE } from '../domain/person.ts';
import type { Arrival } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';
import { fromBetterAuth, type Log } from './faults.ts';
import { apple, google, type SignInApp } from './providers.ts';
import type { Seal } from './secrets.ts';
import { createStore } from './store.ts';
import { type Visit, visitNow } from './visit.ts';

export type Settings = {
  readonly appUrl: string;
  readonly secret: string;
  readonly google: SignInApp;
  readonly apple: SignInApp;
};
type Options = Settings & {
  readonly door: SignInDoor;
  readonly seal: Seal;
  readonly log: Log;
  readonly signUp: (arrival: Arrival, note: Note | undefined, language: Visit['language']) => Promise<Result<UserId>>;
  /** What a person who just came in had said on the page that they came from. */
  readonly keepNote: (user: UserId, note: Note, language: Visit['language']) => Promise<void>;
};

const DAY = 24 * 60 * 60;
const LINK_LIVES = 10 * 60;
/** A browser takes a __Host- cookie only over https, for the whole site, and from no other name below ours. */
const COOKIES = '__Host-app';
export const SESSION_COOKIE = `${COOKIES}.session_token`;

/** With a link the note lies beside the link, with Google and Apple in the locked cookie that went along. */
const noteNow = async (): Promise<Note | undefined> => {
  const visit = visitNow();
  if (visit?.note) return visit.note;
  const state = await getOAuthState();
  if (!state) return undefined;
  const { agreed, timeZone, invitation } = state as Record<string, unknown>;
  const read = noteSchema.safeParse({ agreed, timeZone, ...(invitation === undefined ? {} : { invitation }) });
  return read.success ? read.data : undefined;
};

/** The hash of a link's token, which also needs the browser that asked. In another browser the link is one that nobody made. */
export const linkHash = (seal: Seal, browser: string, token: string): string => seal('link', browser, token);

/**
 * Asks Google and Apple for their addresses when somebody first presses the button, for 10 seconds at most. The plugin by itself
 * asks at the start and without an end, and until they answer nobody comes in by link either. What it couldn't reach then it
 * keeps under this name and asks again later. So here everything begins there. providers.test.ts would notice a new name.
 */
const whenPressed = (config: GenericOAuthConfig[]) => ({
  ...genericOAuth({ config }),
  init: () => ({ context: { genericOAuthPendingDiscovery: new Map(config.map((one) => [one.providerId, one])) } }),
});

const pluginsOf = ({ appUrl, seal, ...settings }: Options) => [
  magicLink({
    expiresIn: LINK_LIVES,
    storeToken: { type: 'custom-hasher', hash: async (token) => linkHash(seal, visitNow()?.browser ?? '', token) },
    sendMagicLink: ({ url, token }) => visitNow()?.onLink?.({ url, token }),
  }),
  whenPressed([google(settings.google), apple(settings.apple)]),
  passkey({
    ...{ rpID: new URL(appUrl).hostname, rpName: brand.name, origin: appUrl },
    // It stands for a whole sign-in, so the device has to find it by itself and ask who is holding it.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    schema: { passkey: { fields: { credentialID: 'credentialId' } } },
  }),
];

export const createBetterAuth = (options: Options) => {
  const { appUrl, secret, door, seal, log, signUp, keepNote } = options;
  const makePerson = async (arrival: Arrival): Promise<UserId> => {
    const made = await signUp(arrival, await noteNow(), visitNow()?.language ?? FIRST_LANGUAGE);
    if (made.ok) return made.value;
    throw new APIError('BAD_REQUEST', { code: made.error.code, message: made.error.code });
  };
  return betterAuth({
    ...{ appName: brand.name, baseURL: appUrl, basePath: '/api/auth', trustedOrigins: [appUrl], secret },
    database: createStore({ door, sealToken: (token) => seal('session', token), makePerson }),
    user: { fields: { name: 'displayName', image: 'imageUrl' } },
    session: { expiresIn: 30 * DAY, updateAge: DAY, freshAge: DAY, cookieCache: { enabled: false } },
    account: {
      accountLinking: { enabled: true },
      updateAccountOnSignIn: false,
      // In a locked cookie, so no link of a sign-in that's under way stands in the database.
      storeStateStrategy: 'cookie',
    },
    verification: { storeIdentifier: 'hashed', disableCleanup: true },
    databaseHooks: {
      account: {
        // They're for signing in and nothing else, so what Google and Apple gave is thrown away once it was read.
        create: { before: async () => ({ data: { accessToken: null, refreshToken: null, idToken: null } }) },
      },
      session: {
        create: {
          before: async ({ userId }) => {
            const note = await noteNow();
            if (note) await keepNote(userId as UserId, note, visitNow()?.language ?? FIRST_LANGUAGE);
          },
        },
      },
    },
    plugins: pluginsOf(options),
    advanced: {
      // Said aloud, because Better Auth leaves both checks out when NODE_ENV is `test`.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      useSecureCookies: false,
      cookiePrefix: COOKIES,
      defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' },
      database: { generateId: false },
    },
    // ACC-6 counts by itself, for all machines together.
    rateLimit: { enabled: false },
    // Thrown, a fault of ours reaches our own log. Else the router prints it whole.
    onAPIError: { errorURL: `${appUrl}/sign-in`, throw: true },
    logger: { level: 'error', log: fromBetterAuth(log) },
    telemetry: { enabled: false },
  });
};
export type BetterAuth = ReturnType<typeof createBetterAuth>;
