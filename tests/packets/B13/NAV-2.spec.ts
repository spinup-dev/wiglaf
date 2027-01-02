// NAV-2: The web app goes where the table says (SPEC.md 14.3). SignIn leads to "Today, or the page they wanted", SignUp to
// Welcome, and the two to each other. The page they wanted comes in the address, which anybody can write. So it leads only to
// our own pages: a passkey's way ends in the page itself, and no server looks at it again.
import { expect, HOME, PAGES, pressWay, SIGN_IN, SIGN_UP, test, WAYS, whereTo } from './page.ts';
import { addPasskey } from './passkey.ts';
import { PASSKEY_END } from './server.ts';

const WANTED = '/tasks/find-5-photographers?show=files';
const signInTo = (next: string): string => `${SIGN_IN}?${new URLSearchParams({ next })}`;

test('NAV-2: SignIn and SignUp lead to each other', async ({ visitor }) => {
  await visitor.openReady(SIGN_IN);
  await visitor.at('Start with Wiglaf').click();
  await expect(visitor.page).toHaveURL(`${HOME}${SIGN_UP}`);
  await expect(visitor.at('Make a passkey')).toBeVisible();
  await visitor.at('Sign in').click();
  await expect(visitor.page).toHaveURL(`${HOME}${SIGN_IN}`);
  await expect(visitor.at('Use a passkey')).toBeVisible();
});

for (const way of WAYS) {
  test(`NAV-2, by ${way}: Today, or the page they wanted, and Welcome for who is new`, async ({ visitor }) => {
    for (const [address, to] of [
      [SIGN_IN, '/'],
      [signInTo(WANTED), WANTED],
    ] as const) {
      await visitor.openReady(address);
      const { body } = await pressWay(visitor, PAGES[0], way);
      expect(whereTo(body.callbackURL).href).toBe(`${HOME}${to}`);
    }
    for (const page of PAGES) {
      await visitor.openReady(page.path);
      const { body } = await pressWay(visitor, page, way);
      expect(whereTo(body.newUserCallbackURL ?? body.callbackURL).href, page.path).toBe(`${HOME}/welcome`);
    }
  });
}
test('NAV-2, by Google and Apple: the browser goes to where the sign-in service says', async ({ visitor }) => {
  for (const name of ['google', 'apple'] as const) {
    await visitor.openReady(SIGN_IN);
    await pressWay(visitor, PAGES[0], name);
    await expect(visitor.page).toHaveURL(`https://${name}.example/choose?state=s1`);
  }
});

for (const [address, to] of [
  [SIGN_IN, '/'],
  [signInTo(WANTED), WANTED],
] as const)
  test(`NAV-2, by passkey from ${address}`, async ({ visitor }) => {
    await addPasskey(visitor.page);
    await visitor.openReady(address);
    await visitor.at('Use a passkey').click();
    await expect(visitor.page).toHaveURL(`${HOME}${to}`);
  });

const ELSEWHERE = [
  'https://evil.example/',
  '//evil.example/',
  '/\\evil.example/',
  '\\\\evil.example/',
  '/\t/evil.example/',
  ' https://evil.example/',
  'https:evil.example',
  'https://wiglaf.example.evil.example/',
  'https://wiglaf.example@evil.example/',
  'javascript:document.body.append("evil.example")',
  'data:text/html,evil.example',
];
for (const next of ELSEWHERE)
  test(`NAV-2: an address that leads away is not followed, ${JSON.stringify(next)}`, async ({ visitor }) => {
    await addPasskey(visitor.page);
    await visitor.openReady(signInTo(next));
    const { body } = await pressWay(visitor, PAGES[0], 'link');
    for (const name of ['callbackURL', 'newUserCallbackURL', 'errorCallbackURL'])
      expect(whereTo(body[name] ?? '/').origin, name).toBe(HOME);

    await visitor.openReady(signInTo(next));
    await visitor.at('Use a passkey').click();
    await expect.poll(() => visitor.server.to(PASSKEY_END).length).toBe(1);
    // It goes somewhere, and that is ours.
    await expect(visitor.page).not.toHaveURL(new RegExp(`^${HOME}${SIGN_IN}\\?`));
    expect(new URL(visitor.page.url()).origin).toBe(HOME);
    expect(visitor.outside).toEqual([]);
    expect((await visitor.words()).join(' ')).not.toContain('evil.example');
  });
