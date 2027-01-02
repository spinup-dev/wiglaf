# auth

Coming in: Google, Apple, passkeys and links by mail, sessions, the first workspace, and the yes to our papers. Better Auth does the protocols, and this folder decides what may happen.

```ts
import { createSessions } from '@app/gateway/auth';

const sessions = createSessions({ db, mailer, clock, appUrl, secret, google, apple, papers, log });
await sessions.fetch(request);          // /api/auth/*, /api/v1/me and /api/v1/invitations/:token
await sessions.caller(request, ws);     // who asks, for every other route
```

- `transport/routes.ts` has every address that is open. The rest of Better Auth is shut.
- A new person, their yes, their workspace, agent, helpers and settings are one transaction. It begins as `app_auth` and takes `app_rw` for the workspace's part (`adapters/homes.ts`).
- All work here goes through `SignInDoor`. Work inside other work joins its transaction, so never call `withSignIn` or `withWorkspace` inside it.
- A link's hash holds the cookie of the browser that asked. In another browser it's a link that nobody made, and the right one still works.
- A yes at sign-in counts also for somebody who was here before. Without one, a link is sent all the same and opens only an account that's there: another answer would tell which addresses are new.
- `auth_verifications` also holds the tries of ACC-6, for an hour: `asked:<address>:<link>` and `wrong:<network>`, as hashes.
- Sessions last 30 days from the last day they were used. They're read from Postgres each time, so an ended one stops at once.
- A page that somebody is sent back to gets `?error=` with Better Auth's code, such as INVALID_TOKEN for a link that's over, or with one of ours: BAD_INPUT without a yes to the papers.
- Who comes in from the page of an invitation has said yes to it, if it's for their address. `invitation` of the note does that, also for somebody who has an account.
- The phone sends the cookie's value as `Authorization: Bearer`. To open a link it also needs the cookie `__Host-app.browser`.
- Google and Apple are asked for their addresses at the first press. Mail works without them.
- `clientSecret` of Apple is a signed token that ends after 6 months at most. Whoever starts the program makes it.

Two things wait for the owner, and are marked PROVISIONAL: `POST /api/v1/me/agreements` (`application/agree.ts`), and a first sign-up by passkey (`transport/routes.ts`).
