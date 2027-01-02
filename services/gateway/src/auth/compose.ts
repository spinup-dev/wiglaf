import type { Db } from '@app/db';
import type { Clock, Mailer, PlanLimits, Result, Sessions as SessionsDoor } from '@app/protocol';
import { getIP } from 'better-auth/api';
import plans from '../../../../packages/billing/plans.json' with { type: 'json' };
import { createBetterAuth, linkHash, SESSION_COOKIE, type Settings } from './adapters/better-auth.ts';
import { SignInDoor } from './adapters/door.ts';
import { type Log, tellable } from './adapters/faults.ts';
import { HomesInPostgres } from './adapters/homes.ts';
import { InvitationsInPostgres } from './adapters/invitations.ts';
import { AgreementsInPostgres, PeopleInPostgres } from './adapters/people.ts';
import { PressesInPostgres } from './adapters/presses.ts';
import { createSealer, newSecret, newTraceId, sha256 } from './adapters/secrets.ts';
import { Sessions } from './adapters/sessions.ts';
import { TriesInPostgres } from './adapters/tries.ts';
import { during } from './adapters/visit.ts';
import { Agree } from './application/agree.ts';
import { AskForLink } from './application/ask-for-link.ts';
import { ComeIn } from './application/come-in.ts';
import { AnswerInvitation } from './application/invitation.ts';
import { KeepNote } from './application/keep-note.ts';
import { Look } from './application/look.ts';
import { SignUp } from './application/sign-up.ts';
import { Welcome } from './application/welcome.ts';
import type { Paper } from './domain/papers.ts';
import { refused } from './domain/refusal.ts';
import { answerAgreements } from './transport/agreements.ts';
import { json, refusal, withCookies } from './transport/answers.ts';
import { type Asked, readAsking } from './transport/asking.ts';
import { answerInvitation, answerLookAtInvitation } from './transport/invitations.ts';
import { createFetch } from './transport/routes.ts';
import { answerAsIs, answerAskForLink, answerOpenLink, answerPasskey, answerProvider } from './transport/sign-in.ts';

export type Needs = Settings & {
  /** packages/db. Accounts and sessions go through withSignIn. */
  readonly db: Pick<Db, 'withSignIn' | 'withWorkspace'>;
  readonly mailer: Mailer;
  readonly clock: Clock;
  /** What a person has to have agreed to. A new version comes with a new start of the program. */
  readonly papers: readonly Paper[];
  /** What went wrong, for the program's own log. Without it nobody hears of it. */
  readonly log?: Log;
};
export type Gateway = SessionsDoor & { readonly fetch: (request: Request) => Promise<Response> };

const BROWSER_COOKIE = '__Host-app.browser';
const COOKIES = { session: SESSION_COOKIE, browser: BROWSER_COOKIE };

const freePlan = (): PlanLimits => {
  const free = (plans.plans as readonly PlanLimits[]).find(({ plan }) => plan === 'free');
  if (!free) throw new Error('packages/billing/plans.json has no Free plan.');
  return free;
};

/** Everything that talks to Postgres or Better Auth, made once. */
const connect = (needs: Needs, log: Log) => {
  const { db, clock, papers } = needs;
  const door = new SignInDoor(db);
  const { together } = door;
  const seal = createSealer(needs.secret);
  const people = new PeopleInPostgres(door);
  const agreements = new AgreementsInPostgres(door);
  const homes = new HomesInPostgres({ door, db, freePlan: freePlan() });
  const tries = new TriesInPostgres({ door, clock, seal });
  const invitations = new InvitationsInPostgres(door);
  const presses = new PressesInPostgres({ door, clock, seal });
  const signUp = new SignUp({ people, agreements, homes, invitations, together, papers });
  const keepNote = new KeepNote({ people, agreements, invitations, together, papers });
  const auth = createBetterAuth({
    ...needs,
    ...{ door, seal, log },
    signUp: (arrival, note, language) => signUp.run(arrival, note, language),
    keepNote: (user, note, language) => keepNote.run(user, note, language),
  });
  const sessions = new Sessions({ door, auth });
  const invitation = new AnswerInvitation({ sessions, homes, invitations, presses, together });
  return { together, seal, people, agreements, homes, tries, auth, sessions, invitation };
};
type Connected = ReturnType<typeof connect>;

const signInAnswerers = ({ mailer, clock }: Needs, { together, tries, auth, seal }: Connected) => {
  const needs = {
    ...{ clock, cookies: COOKIES, newBrowser: newSecret, hashOfInvitation: sha256 },
    askForLink: new AskForLink({ tries, mailer, together }),
    comeIn: new ComeIn({ tries, together }),
    handle: (request: Request, visit: Parameters<typeof during>[0]) => during(visit, () => auth.handler(request)),
    hashOfLink: (browser: string, token: string) => linkHash(seal, browser, token),
    noteOf: (hash: string) => tries.noteOf(hash),
    // Without an address all of them count as one network, so a wrong setting shuts the door and never opens it.
    networkOf: (request: Request) => getIP(request, auth.options) ?? 'unknown',
  };
  return {
    askForLink: answerAskForLink(needs),
    openLink: answerOpenLink(needs),
    passkey: answerPasskey(needs),
    provider: answerProvider(needs),
    asIs: answerAsIs(needs),
  };
};

const ignore: Log = () => undefined;

export const createSessions = (needs: Needs): Gateway => {
  const { clock, appUrl, papers, log = ignore } = needs;
  const connected = connect(needs, log);
  const { sessions, homes, agreements, people, together, invitation } = connected;
  const look = new Look({ sessions, homes, agreements, papers, newTraceId });
  const welcome = new Welcome({ people, homes, together });
  const read = (request: Request): Asked => readAsking(request, COOKIES, appUrl);
  const onFault = (thrown: unknown): void => log({ what: 'sign_in', words: 'not finished', ...tellable(thrown) });
  const me = async (asked: Asked): Promise<Response> => {
    const seen = await look.me(asked);
    return seen.ok ? withCookies(json(seen.value.me), seen.value.cookies) : refusal(seen.error, clock.now());
  };
  const forInvitations = { invitation, clock, hashOfInvitation: sha256 };
  const answerers = {
    ...signInAnswerers(needs, connected),
    ...{ lookAtInvitation: answerLookAtInvitation(forInvitations), invitation: answerInvitation(forInvitations) },
    ...{ me, agreements: answerAgreements({ agree: new Agree({ sessions, agreements, papers }), clock }) },
  };
  const orInternal = async <T>(work: () => Promise<Result<T>>): Promise<Result<T>> => {
    try {
      return await work();
    } catch (thrown) {
      onFault(thrown);
      return refused('INTERNAL', `sign-in: ${Object.values(tellable(thrown)).join(' ')}`);
    }
  };
  return {
    fetch: createFetch({ answerers, read, appUrl, clock, onFault }),
    caller: (request, ws) => orInternal(() => look.caller(read(request), ws)),
    end: (user, which) => sessions.end(user, which),
    welcome: (user, timeZone, language, invitation) =>
      orInternal(() => welcome.run(user, { timeZone, language, invitation })),
  };
};
