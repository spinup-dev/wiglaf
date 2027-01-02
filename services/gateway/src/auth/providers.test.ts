import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createSessions } from './index.ts';

const APP = 'https://app.example';
let asked = 0;
let isUp = false;
let server: Server;
let issuer: string;

const about = (): object => ({
  ...{
    issuer,
    authorization_endpoint: `${issuer}/authorize`,
    token_endpoint: `${issuer}/token`,
    jwks_uri: `${issuer}/keys`,
  },
  id_token_signing_alg_values_supported: ['RS256'],
});
beforeAll(async () => {
  server = createServer((_, response) => {
    asked += 1;
    response.writeHead(isUp ? 200 : 503, { 'content-type': 'application/json' });
    response.end(JSON.stringify(isUp ? about() : {}));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((done) => server.close(done));
});

const noDoor = (): never => {
  throw new Error('No database is needed here');
};
const start = () => {
  const app = { issuer, clientId: 'app', clientSecret: 'for this test only' };
  return createSessions({
    ...{
      db: { withSignIn: noDoor, withWorkspace: noDoor },
      mailer: { send: noDoor },
      clock: { now: () => Date.now() },
    },
    ...{ appUrl: APP, secret: 'for this test only, and long enough for it', google: app, apple: app, papers: [] },
  });
};
const press = (gateway: ReturnType<typeof start>): Promise<Response> =>
  gateway.fetch(
    new Request(`${APP}/api/auth/sign-in/social`, {
      ...{ method: 'POST', headers: { 'content-type': 'application/json', origin: APP } },
      body: JSON.stringify({ provider: 'google', callbackURL: '/', additionalData: {} }),
    }),
  );

test('Google is asked only once somebody presses its button, and may be away at first', async () => {
  const gateway = start();
  expect((await gateway.fetch(new Request(`${APP}/api/auth/passkey/list-user-passkeys`))).status).toBe(401);
  expect(asked).toBe(0);

  const away = await press(gateway);
  expect([away.status, await away.json()]).toEqual([502, { error: { code: 'PROVIDER_DOWN' } }]);

  isUp = true;
  const back = await press(gateway);
  expect(back.status).toBe(200);
  const { url } = (await back.json()) as { url: string };
  expect(new URL(url).origin).toBe(issuer);
  // Only the three that signing in needs.
  expect(new URL(url).searchParams.get('scope')?.split(' ').sort()).toEqual(['email', 'openid', 'profile']);
});
