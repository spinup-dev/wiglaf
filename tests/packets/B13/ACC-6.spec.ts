// ACC-6: Ten wrong tries an hour for one address or network slow down, and say nothing about whether the account exists.
// K03 gives a new and a known address the same answer. Here the pages say the same words, and ask nothing else about an address.
import { expect, SIGN_IN, SIGN_UP, test } from './page.ts';
import { LINK, refused } from './server.ts';

const HOUR = 3_600_000;

for (const path of [SIGN_IN, SIGN_UP])
  test(`ACC-6, ${path}: every address gets the same words and the same one question`, async ({ visitor }) => {
    const said: string[] = [];
    for (const email of ['known@lantern.example', 'fresh@harbour.example']) {
      await visitor.openReady(path);
      const before = await visitor.words();
      const asked = visitor.server.asked.length;
      await visitor.askForLink(email);
      said.push((await visitor.newWords(before)).replaceAll(email, '<the address>'));
      const about = visitor.server.asked.slice(asked).filter((one) => JSON.stringify(one.body).includes(email));
      expect(about.map((one) => one.path)).toEqual([LINK]);
    }
    expect(said[1]).toBe(said[0]);
  });

test('ACC-6: after too many tries it says to wait, and not that something broke', async ({ visitor }) => {
  const said: string[] = [];
  for (const answer of [refused(429, 'RATE_LIMITED', { retryAt: Date.now() + HOUR }), refused(500, 'INTERNAL')]) {
    await visitor.openReady(SIGN_IN);
    const before = await visitor.words();
    visitor.server.refuseOnce(LINK, answer);
    await visitor.askForLink('known@lantern.example');
    said.push(await visitor.newWords(before));
  }
  expect(said[0]).not.toMatch(/RATE_LIMITED|429/);
  expect(said[0]).not.toBe(said[1]);
});
