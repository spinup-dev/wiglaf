// What holds for every press on these pages. A press is sent once, also when it's a double one ("A retry never does it twice",
// the skill writing-code), and a refusal says so, keeps what was typed and can be tried again (`failed` is one of BLK-7's states).
import { expect, JOIN, SIGN_IN, test } from './page.ts';
import { addPasskey } from './passkey.ts';
import { type Answer, INVITATION, LINK, PASSKEY_END, PROVIDER, refused } from './server.ts';

const EMAIL = 'tara@harbour.example';

for (const { words, door, path } of [
  { words: 'Email me a link', door: LINK, path: SIGN_IN },
  { words: 'Continue with Google', door: PROVIDER, path: SIGN_IN },
  { words: 'Use a passkey', door: PASSKEY_END, path: SIGN_IN },
  { words: 'Email me a link', door: LINK, path: JOIN },
  { words: 'Say no', door: INVITATION, path: JOIN },
])
  test(`${path}: "${words}", pressed again and again, is sent once`, async ({ visitor }) => {
    await addPasskey(visitor.page);
    await visitor.openReady(path);
    if (path === SIGN_IN) await visitor.field.fill(EMAIL);
    const go = visitor.server.hold();
    const sent = () => visitor.server.sent().filter((one) => one.path === door).length;
    const all = () => visitor.server.asked.length;
    const before = all();
    await visitor.at(words).dblclick();
    await expect.poll(all, 'the press is sent').toBeGreaterThan(before);
    // The answer is slow, and the person presses once more. The button may be off by now.
    const button = visitor.at(words);
    if (await button.count()) await button.click({ force: true, timeout: 1000 }).catch(() => undefined);
    await visitor.page.waitForTimeout(200);
    go();
    await expect.poll(sent, 'it arrives').toBe(1);
    await visitor.page.waitForTimeout(200);
    expect(sent()).toBe(1);
  });

const REFUSALS: [string, Answer][] = [
  ['a fault of ours', refused(500, 'INTERNAL')],
  ['too many tries', refused(429, 'RATE_LIMITED', { retryAt: Date.now() + 60_000 })],
  ['an address that is refused', refused(400, 'BAD_INPUT')],
  ['a page of the door in front', { status: 502, body: '<h1>Bad Gateway</h1>' }],
  ['a line that is down', 'line down'],
];
for (const [what, answer] of REFUSALS)
  test(`after ${what} the address is still there, and the same press works`, async ({ visitor }) => {
    await visitor.openReady(SIGN_IN);
    const before = await visitor.words();
    visitor.server.refuseOnce(LINK, answer);
    await visitor.askForLink(EMAIL);
    const said = await visitor.newWords(before);
    expect(said).not.toMatch(/INTERNAL|RATE_LIMITED|BAD_INPUT|Bad Gateway|undefined|fetch/);
    await expect(visitor.field).toHaveValue(EMAIL);

    await visitor.at('Email me a link').click();
    await expect.poll(() => visitor.server.to(LINK).length).toBe(2);
    expect(visitor.server.to(LINK)[1]?.body.email).toBe(EMAIL);
    await expect.poll(async () => (await visitor.words()).join('\n'), 'it says something else now').not.toContain(said);
  });

for (const { words, door } of [
  { words: 'Continue with Google', door: PROVIDER },
  { words: 'Use a passkey', door: PASSKEY_END },
])
  test(`when "${words}" is refused, the person stays, with what they typed`, async ({ visitor }) => {
    await addPasskey(visitor.page);
    await visitor.openReady(SIGN_IN);
    await visitor.field.fill(EMAIL);
    const before = await visitor.words();
    visitor.server.refuseOnce(door, refused(401, 'NOT_SIGNED_IN'));
    await visitor.at(words).click();
    await visitor.newWords(before);
    await expect(visitor.field).toHaveValue(EMAIL);
    expect(new URL(visitor.page.url()).pathname).toBe(SIGN_IN);
    expect(visitor.outside).toEqual([]);
    await visitor.at(words).click();
    await expect.poll(() => visitor.server.to(door).length, 'the same press works').toBe(2);
  });

test('an address that is none gets words, and no mail', async ({ visitor }) => {
  await visitor.openReady(SIGN_IN);
  const before = await visitor.words();
  await visitor.askForLink('tara at harbour');
  const said = await visitor.newWords(before);
  await expect(visitor.field).toHaveValue('tara at harbour');
  await visitor.field.fill(EMAIL);
  await visitor.at('Email me a link').click();
  await expect.poll(() => visitor.server.to(LINK).at(-1)?.body.email).toBe(EMAIL);
  await expect.poll(async () => (await visitor.words()).join('\n')).not.toContain(said);
});
