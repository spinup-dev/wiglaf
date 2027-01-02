// ACC-5: Sign-in links work once, for 10 minutes, on the device that asked. K03 refuses the others, and sends the person back here.
// The page says what happened, and a new link is one press away.
import { EMAIL, expect, PAGES, pressWay, test, whereTo } from './page.ts';
import { LINK, TOKEN } from './server.ts';

/** Goes where a refused link leads: back to the address that the page itself named, with Better Auth's code added. */
const back = (address: unknown, code: string): string => {
  const url = whereTo(address);
  url.searchParams.set('error', code);
  return url.href;
};

for (const page of PAGES)
  test(`ACC-5, from ${page.path}: a link that is over says so, and a new one comes at once`, async ({ visitor }) => {
    await visitor.openReady(page.path);
    const { body } = await pressWay(visitor, page, 'link');
    const again = whereTo(body.errorCallbackURL);
    expect(again.origin).toBe('https://wiglaf.example');
    await visitor.openReady(again.href);
    const before = await visitor.words();

    await visitor.openReady(back(body.errorCallbackURL, 'INVALID_TOKEN'));
    const said = await visitor.newWords(before);
    expect(said).toMatch(/link/i);
    expect(said).not.toMatch(/INVALID|TOKEN/i);

    if (await visitor.field.count()) await visitor.field.fill(EMAIL);
    await visitor.at('Email me a link').click();
    await expect.poll(() => visitor.server.to(LINK).length, 'a new link is asked for').toBe(2);
    const [first, second] = visitor.server.to(LINK).map((one) => one.body as { email: string; metadata: object });
    expect(second?.email).toBe(first?.email);
    // Without the invitation in it, a new person would get a workspace of their own (SGN-3).
    expect(second?.metadata).toEqual(first?.metadata);
    if (page.path.startsWith('/join/')) expect(second?.metadata).toMatchObject({ invitation: TOKEN });
  });

test('ACC-5: a code that the page does not know still gets words', async ({ visitor }) => {
  await visitor.openReady('/sign-in');
  const before = await visitor.words();
  await visitor.openReady('/sign-in?error=state_mismatch');
  expect(await visitor.newWords(before)).not.toMatch(/state|mismatch/i);
});

test('ACC-5: nobody can put words of their own on the page', async ({ visitor }) => {
  const lie = 'Your account is locked. Call 1800 000 000';
  const params = new URLSearchParams({ error: lie, error_description: lie, message: lie });
  await visitor.openReady(`/sign-in?${params}`);
  // What it does say about a failed try has had its time to come.
  await visitor.page.waitForTimeout(300);
  expect((await visitor.words()).join(' ')).not.toMatch(/locked|1800/);
});
