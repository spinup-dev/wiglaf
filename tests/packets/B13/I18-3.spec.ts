// I18-3: The language is picked in Settings, and comes from the browser at first. On these pages it's always "at first".
import { expect, JOIN, SEND, SIGN_IN, SIGN_UP, test } from './page.ts';
import { LOOK } from './server.ts';

const HINDI = /\p{Script=Devanagari}/u;

test.describe('a browser in Hindi', () => {
  test.use({ locale: 'hi-IN' });
  for (const path of [SIGN_IN, SIGN_UP, JOIN])
    test(`I18-3, ${path}: reads Hindi`, async ({ visitor }) => {
      await visitor.open(path);
      if (path === JOIN) await expect(visitor.page.locator('body')).toContainText(LOOK.workspace);
      const buttons = visitor.page.getByRole('button');
      await expect.poll(() => buttons.count()).toBeGreaterThanOrEqual(4);
      for (const words of await buttons.allInnerTexts()) expect(words).toMatch(HINDI);
      await expect(visitor.at(SEND)).toHaveCount(0);
    });
});

test.describe('a browser in a language we do not have', () => {
  test.use({ locale: 'fr-FR' });
  test('I18-3: reads English', async ({ visitor }) => {
    await visitor.openReady(SIGN_IN);
    await expect(visitor.at('Continue with Google')).toBeVisible();
  });
});
