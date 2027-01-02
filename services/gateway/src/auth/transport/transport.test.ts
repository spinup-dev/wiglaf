import { expect, test } from 'vitest';
import { fromBetterAuth, tellable } from '../adapters/faults.ts';
import { inOurWords } from './answers.ts';
import { isFromElsewhere, readAsking } from './asking.ts';

const APP = 'https://app.example';
const NAMES = { session: 'session', browser: 'browser' };
const post = (headers: Record<string, string>): Request => new Request(`${APP}/api`, { method: 'POST', headers });

test.each([
  [{ origin: 'https://elsewhere.example' }, true],
  [{ origin: 'null' }, true],
  [{ origin: APP, 'sec-fetch-site': 'cross-site' }, true],
  [{ 'sec-fetch-site': 'same-site' }, true],
  [{ origin: APP, 'sec-fetch-site': 'same-origin' }, false],
  [{}, false],
])('a form with %j comes from elsewhere: %s', (headers, isSo) => {
  expect(isFromElsewhere(post(headers as Record<string, string>), APP)).toBe(isSo);
});

test('the token of the phone stands in place of the cookie, and never adds one of its own', () => {
  const both = post({ cookie: 'session=old; challenge=c', authorization: 'Bearer new.sign%3D' });
  const read = readAsking(both, NAMES, APP);
  expect(read.headers.get('cookie')).toBe('challenge=c; session=new.sign%3D');
  expect(read.via).toBe('phone');
  const sly = readAsking(post({ authorization: 'Bearer a; session=b' }), NAMES, APP);
  expect([sly.headers.get('cookie'), sly.via]).toEqual([null, 'web']);
});

const redirect = (location: string): Response => new Response(null, { status: 302, headers: { location } });
test.each([
  ['/sign-in?error=INVALID_TOKEN', '/sign-in?error=EXPIRED'],
  [`${APP}/sign-in?error=BAD_INPUT&error_description=x`, `${APP}/sign-in?error=BAD_INPUT`],
  ['/sign-in?error=toString', '/sign-in?error=INTERNAL'],
  ['/sign-in?error=Call+this+number', '/sign-in?error=INTERNAL'],
  ['/welcome', '/welcome'],
])('%s leads to %s', (from, to) => {
  expect(inOurWords(redirect(from), 0).headers.get('location')).toBe(to);
});
test('a refusal says its code and nothing of Better Auth’s', async () => {
  const answer = inOurWords(Response.json({ message: 'meera@x.test' }, { status: 403 }), 0);
  expect(answer.status).toBe(403);
  expect(await answer.json()).toEqual({ error: { code: 'NOT_ALLOWED_HERE' } });
});

test('a log line has the code and the rule, and no address', () => {
  const lines: object[] = [];
  const cause = Object.assign(new Error('meera@x.test is taken'), { code: '23505', constraint: 'users_email_key' });
  const thrown = new Error('Failed query, meera@x.test', { cause });
  fromBetterAuth((line) => lines.push(line))('error', 'Invalid callbackURL: https://x.test/?token=abc', thrown);
  expect(lines).toEqual([
    { what: 'sign_in', words: 'Invalid callbackURL', kind: 'Error', code: '23505', constraint: 'users_email_key' },
  ]);
  expect(tellable('meera@x.test')).toEqual({});
});
