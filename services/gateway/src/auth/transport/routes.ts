import type { Clock } from '@app/protocol';
import { refusal, toPage } from './answers.ts';
import { type Asked, isFromElsewhere } from './asking.ts';

type Answerer = (asked: Asked) => Promise<Response>;
type Answerers = Readonly<
  Record<
    | 'askForLink'
    | 'openLink'
    | 'passkey'
    | 'provider'
    | 'asIs'
    | 'me'
    | 'agreements'
    | 'lookAtInvitation'
    | 'invitation',
    Answerer
  >
>;
/** page: a person's browser goes there itself, so a fault of ours leads them back to signing in. */
type Route = { readonly answer: Answerer; readonly isPage?: true; readonly mayComeFromElsewhere?: true };

const AUTH = '/api/auth';

/** Every address that there is. What Better Auth has beside these, such as changing an address, isn't open. */
const routesOf = (to: Answerers): Readonly<Record<string, Route>> => ({
  [`POST ${AUTH}/sign-in/magic-link`]: { answer: to.askForLink },
  [`GET ${AUTH}/magic-link/verify`]: { answer: to.openLink, isPage: true },
  [`POST ${AUTH}/sign-in/social`]: { answer: to.provider },
  [`GET ${AUTH}/callback/google`]: { answer: to.asIs, isPage: true },
  [`GET ${AUTH}/callback/apple`]: { answer: to.asIs, isPage: true },
  // Apple's own page sends this form. It only leads on to the line above, where the locked cookie is asked for.
  [`POST ${AUTH}/callback/apple`]: { answer: to.asIs, isPage: true, mayComeFromElsewhere: true },
  [`GET ${AUTH}/passkey/generate-authenticate-options`]: { answer: to.asIs },
  [`POST ${AUTH}/passkey/verify-authentication`]: { answer: to.passkey },
  // Only for somebody who is in. PROVISIONAL: a first sign-up by passkey waits for the owner's answer, and would begin here.
  [`GET ${AUTH}/passkey/generate-register-options`]: { answer: to.asIs },
  [`POST ${AUTH}/passkey/verify-registration`]: { answer: to.asIs },
  [`GET ${AUTH}/passkey/list-user-passkeys`]: { answer: to.asIs },
  [`POST ${AUTH}/passkey/update-passkey`]: { answer: to.asIs },
  [`POST ${AUTH}/passkey/delete-passkey`]: { answer: to.asIs },
  [`POST ${AUTH}/sign-out`]: { answer: to.asIs },
  'GET /api/v1/me': { answer: to.me },
  'GET /api/v1/invitations/:token': { answer: to.lookAtInvitation },
  'POST /api/v1/invitations/:token': { answer: to.invitation },
  // PROVISIONAL, as application/agree.ts says.
  'POST /api/v1/me/agreements': { answer: to.agreements },
});

const patternOf = (path: string): string =>
  path.replace(/^\/api\/v1\/invitations\/[^/]+$/, '/api/v1/invitations/:token');

type Options = {
  readonly answerers: Answerers;
  readonly read: (request: Request) => Asked;
  readonly appUrl: string;
  readonly clock: Clock;
  readonly onFault: (thrown: unknown) => void;
};

export const createFetch = ({ answerers, read, appUrl, clock, onFault }: Options) => {
  const routes = new Map(Object.entries(routesOf(answerers)));
  return async (request: Request): Promise<Response> => {
    const route = routes.get(`${request.method} ${patternOf(new URL(request.url).pathname)}`);
    if (!route) return refusal({ code: 'NOT_FOUND' }, clock.now());
    if (request.method !== 'GET' && !route.mayComeFromElsewhere && isFromElsewhere(request, appUrl))
      return refusal({ code: 'NOT_ALLOWED_HERE' }, clock.now());
    try {
      return await route.answer(read(request));
    } catch (thrown) {
      onFault(thrown);
      return route.isPage ? toPage(`${appUrl}/sign-in?error=INTERNAL`) : refusal({ code: 'INTERNAL' }, clock.now());
    }
  };
};
