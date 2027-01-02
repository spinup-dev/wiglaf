// Google and Apple, as far as signing in needs them: OpenID Connect on localhost. The test says who sits in front of it.
// It's as strict as the real ones: a code works once, only for the app, the address and the browser that it was made for.
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { SignInApp } from './built.ts';

export type Account = { sub: string; email: string; name: string };
/** Where the browser goes from the provider's page. Apple sends a form, Google a plain address. */
export type WayBack = { address: string; form?: Record<string, string> };

type Given = {
  account: Account;
  scopes: string[];
  redirectUri: string;
  challenge: string | null;
  nonce: string | null;
};

const KEY_ID = 'k03';
const base64url = (value: string | Buffer): string => Buffer.from(value).toString('base64url');

const bodyOf = async (request: IncomingMessage): Promise<URLSearchParams> => {
  const pieces: Buffer[] = [];
  for await (const piece of request) pieces.push(piece as Buffer);
  return new URLSearchParams(Buffer.concat(pieces).toString());
};

export class Provider {
  readonly name: 'google' | 'apple';
  readonly #codes = new Map<string, Given>();
  readonly #keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  readonly #server: Server;
  #issuer = '';

  constructor(name: 'google' | 'apple') {
    this.name = name;
    this.#server = createServer(async (request, response) => {
      const answer = await this.#answer(request);
      response.writeHead(answer ? 200 : 400, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer ?? { error: 'invalid_grant' }));
    });
  }

  async start(): Promise<void> {
    await new Promise<void>((done) => this.#server.listen(0, '127.0.0.1', done));
    this.#issuer = `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((done) => this.#server.close(done));
  }

  app(): SignInApp {
    return { issuer: this.#issuer, clientId: `wiglaf-${this.name}`, clientSecret: `the secret of ${this.name}` };
  }

  /** The person looks at the provider's page, picks this account and goes on. */
  pick(page: string, account: Account): WayBack {
    const url = new URL(page);
    const ask = (name: string): string => url.searchParams.get(name) ?? '';
    const scopes = ask('scope').split(' ');
    if (url.origin !== this.#issuer || url.pathname !== '/authorize')
      throw new Error(`${page} isn't ${this.name}'s page`);
    if (ask('client_id') !== this.app().clientId)
      throw new Error(`${this.name} doesn't know the app ${ask('client_id')}`);
    const isForm = ask('response_mode') === 'form_post';
    if (this.name === 'apple' && !isForm && scopes.some((scope) => scope === 'email' || scope === 'name'))
      throw new Error('Apple: response_mode must be form_post when name or email scope is requested');
    const code = randomBytes(16).toString('hex');
    this.#codes.set(code, {
      account,
      scopes,
      redirectUri: ask('redirect_uri'),
      challenge: url.searchParams.get('code_challenge'),
      nonce: url.searchParams.get('nonce'),
    });
    const back = { code, state: ask('state') };
    if (isForm) return { address: ask('redirect_uri'), form: back };
    const address = new URL(ask('redirect_uri'));
    for (const [name, value] of Object.entries(back)) address.searchParams.set(name, value);
    return { address: address.href };
  }

  async #answer(request: IncomingMessage): Promise<object | undefined> {
    const path = new URL(request.url ?? '/', this.#issuer).pathname;
    if (path === '/.well-known/openid-configuration') return this.#about();
    if (path === '/keys') {
      const key = this.#keys.publicKey.export({ format: 'jwk' });
      return { keys: [{ ...key, kid: KEY_ID, use: 'sig', alg: 'RS256' }] };
    }
    return path === '/token' ? this.#token(await bodyOf(request), request.headers.authorization) : undefined;
  }

  #about(): object {
    return {
      issuer: this.#issuer,
      authorization_endpoint: `${this.#issuer}/authorize`,
      token_endpoint: `${this.#issuer}/token`,
      jwks_uri: `${this.#issuer}/keys`,
      response_types_supported: ['code'],
      response_modes_supported: ['query', 'form_post'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
      code_challenge_methods_supported: ['S256'],
    };
  }

  #token(body: URLSearchParams, authorization: string | undefined): object | undefined {
    const given = this.#codes.get(body.get('code') ?? '');
    this.#codes.delete(body.get('code') ?? '');
    const verifier = body.get('code_verifier') ?? '';
    const isRightBrowser =
      !given?.challenge || createHash('sha256').update(verifier).digest('base64url') === given.challenge;
    if (
      !given ||
      !isRightBrowser ||
      !this.#isOurApp(body, authorization) ||
      body.get('redirect_uri') !== given.redirectUri
    )
      return undefined;
    return {
      access_token: randomBytes(16).toString('hex'),
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: this.#idToken(given),
    };
  }

  #isOurApp(body: URLSearchParams, authorization: string | undefined): boolean {
    const { clientId, clientSecret } = this.app();
    const basic = Buffer.from((authorization ?? '').replace(/^Basic /, ''), 'base64').toString();
    const [id, secret] = authorization
      ? basic.split(':').map(decodeURIComponent)
      : [body.get('client_id'), body.get('client_secret')];
    return id === clientId && secret === clientSecret;
  }

  #idToken({ account, scopes, nonce }: Given): string {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: this.#issuer,
      aud: this.app().clientId,
      sub: account.sub,
      iat: now,
      exp: now + 3600,
      ...(nonce === null ? {} : { nonce }),
      // Apple writes this yes as a word.
      ...(scopes.includes('email')
        ? { email: account.email, email_verified: this.name === 'apple' ? 'true' : true }
        : {}),
      ...(scopes.includes('profile') ? { name: account.name } : {}),
    };
    const text = `${base64url(JSON.stringify({ alg: 'RS256', kid: KEY_ID }))}.${base64url(JSON.stringify(claims))}`;
    return `${text}.${base64url(sign('sha256', Buffer.from(text), this.#keys.privateKey))}`;
  }
}
