// ACC-6: Ten wrong tries an hour for one address or network slow down, and say nothing about whether the account exists.
// built.ts says what a wrong try is here, where nobody has a password.
import { expect, test } from 'vitest';
import { APP_URL, Browser, newNetwork } from './browser.ts';
import type { Note } from './built.ts';
import { Passkey } from './passkey.ts';
import {
  askForLink,
  comeInByLink,
  faultOf,
  getLink,
  makePasskey,
  me,
  NOTE,
  newAddress,
  openLink,
  usePasskey,
} from './ways.ts';
import { HOUR, MINUTE, type World, wait, world } from './world.ts';

const TEN = Array.from({ length: 10 }, (_, n) => n);

/** A link like the real one, with another token in it, as a guesser would write it. */
const guess = (link: string, n: number): string => {
  const url = new URL(link);
  const parts = [...url.searchParams].filter(([, value]) => /^[\w-]{16,}$/.test(value));
  const [name, token] = parts[0] ?? [];
  const wrong = String(n).padStart(2, '0');
  if (name && token) url.searchParams.set(name, `${token.slice(0, -2)}${wrong}`);
  else url.pathname = `${url.pathname.slice(0, -2)}${wrong}`;
  return url.href;
};

const expectRefused = async (answer: Response): Promise<void> => {
  expect(answer.status).toBe(429);
  const { code, retryAt } = await faultOf(answer);
  expect(code).toBe('RATE_LIMITED');
  expect(retryAt).toBeGreaterThan(Date.now());
  expect(retryAt).toBeLessThanOrEqual(Date.now() + HOUR);
};

/** All that a stranger can see of an answer. What differs each time by itself, a date or a cookie's value, is left out. */
const seen = async (answer: Response): Promise<object> => ({
  status: answer.status,
  headers: [...answer.headers.keys()].filter((name) => name !== 'date').sort(),
  cookies: answer.headers.getSetCookie().map((line) => line.replace(/=[^;]*/, '')),
  body: await answer.clone().text(),
});

const knownAddress = async (w: World): Promise<string> => {
  const email = newAddress('known');
  await comeInByLink(w, new Browser(w.gateway), email);
  return email;
};

test('the 11th link for one address is refused, from wherever it is asked, and works again after an hour', async () => {
  const w = await world();
  const email = newAddress('busy');
  // Each from another network, and every second one in capital letters: it's still one address.
  for (const n of TEN) {
    const answer = await askForLink(new Browser(w.gateway), n % 2 ? email.toUpperCase() : email);
    expect(answer.status, `try ${n + 1}`).toBe(200);
  }
  await expectRefused(await askForLink(new Browser(w.gateway), email));
  expect((await askForLink(new Browser(w.gateway), newAddress('calm'))).status, 'another address').toBe(200);

  wait(HOUR + MINUTE);
  const browser = new Browser(w.gateway);
  const answer = await askForLink(browser, email);
  expect(answer.status).toBe(200);
  const link = await w.mailbox.link(email, 10);
  expect(w.mailbox.to(email), 'no mail for the one that was refused').toHaveLength(11);
  await openLink(browser, link ?? '');
  expect(await me(browser)).toMatchObject({ email });
});

test('a new and a known address get the same words, up to the 11th try and with no yes to the terms', async () => {
  const w = await world();
  const [known, fresh] = [await knownAddress(w), newAddress('fresh')];
  wait(HOUR + MINUTE);
  const without: Partial<Note> = { timeZone: NOTE.timeZone, agreed: [] };
  const ask = async (email: string, note: Partial<Note>) => seen(await askForLink(new Browser(w.gateway), email, note));

  expect(await ask(fresh, without), 'with no yes').toEqual(await ask(known, without));
  for (const n of [...TEN, 10]) expect(await ask(fresh, NOTE), `try ${n + 2}`).toEqual(await ask(known, NOTE));
  await expectRefused(await askForLink(new Browser(w.gateway), fresh));
  await expectRefused(await askForLink(new Browser(w.gateway), known));
});

test('after ten wrong links a network is refused, also with a right one', async () => {
  const w = await world();
  const network = newNetwork();
  const email = await knownAddress(w);
  const browser = new Browser(w.gateway, { network });
  const link = await getLink(w, browser, email);
  for (const n of TEN) {
    // Each try from a fresh browser, so it's the network that counts.
    const landed = await openLink(new Browser(w.gateway, { network }), guess(link, n));
    expect(landed.status, `try ${n + 1}`).not.toBe(429);
  }
  // If only wrong ones were refused, a guesser could go on and would notice the right one.
  await expectRefused((await openLink(browser, link)).response);
  expect(await me(browser)).toBeUndefined();

  const elsewhere = new Browser(w.gateway);
  await comeInByLink(w, elsewhere, email);
  expect(await me(elsewhere), 'the same person from another network').toMatchObject({ email });
  wait(HOUR + MINUTE);
  await comeInByLink(w, browser, email);
  expect(await me(browser), 'an hour later').toMatchObject({ email });
});

test('wrong links and wrong passkeys count together', async () => {
  const w = await world();
  const network = newNetwork();
  const email = newAddress('mixed');
  const owner = new Browser(w.gateway);
  await comeInByLink(w, owner, email);
  const passkey = new Passkey(APP_URL);
  await makePasskey(owner, passkey);
  const link = await getLink(w, owner, email);

  const stranger = () => new Browser(w.gateway, { network });
  for (const n of TEN) {
    const answer =
      n % 2
        ? (await openLink(stranger(), guess(link, n))).response
        : await usePasskey(stranger(), new Passkey(APP_URL));
    expect(answer.status, `try ${n + 1}`).not.toBe(429);
  }
  await expectRefused(await usePasskey(stranger(), passkey));
});

test('right tries are not counted: an office of 30 behind one network comes in', async () => {
  const w = await world();
  const network = newNetwork();
  for (let n = 0; n < 30; n += 1) {
    const email = newAddress('office');
    const browser = new Browser(w.gateway, { network });
    await comeInByLink(w, browser, email);
    expect(await me(browser), `person ${n + 1}`).toMatchObject({ email });
  }
});

test('right tries are not counted for an address either', async () => {
  const w = await world();
  const email = newAddress('often');
  for (let n = 0; n < 12; n += 1) {
    const browser = new Browser(w.gateway);
    await comeInByLink(w, browser, email);
    expect(await me(browser), `time ${n + 1}`).toMatchObject({ email });
  }
});
