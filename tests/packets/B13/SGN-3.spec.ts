// SGN-3: An invited person lands in the right workspace with the right role, and sees who invited them. B26 walks the whole way.
// Here the page of the invitation shows what it says, and carries it into every way in.
import type { InvitationLook } from '../../../packages/protocol/src/index.ts';
import { expect, HOME, JOIN, PAGES, pressWay, SEND, test, type Visitor, WAYS } from './page.ts';
import { addPasskey } from './passkey.ts';
import { INVITATION, LINK, LOOK, PASSKEY_END, PROVIDER, refused, TOKEN } from './server.ts';

const PAGE = PAGES[2];
/** People and things of the mockup. Nothing of them is in this invitation, so the page can't know them. See built.ts, 3. */
const OTHERS = /Meera|Lantern|Dev Shah|Lina Roy|Kabir|march-launch|January 11|undefined|null|\{\{/;
const textOf = async (visitor: Visitor): Promise<string> => (await visitor.words()).join('\n');

test('SGN-3: it shows who invites, into what, as what and for which address, and no more', async ({ visitor }) => {
  await visitor.openReady(JOIN);
  const text = await textOf(visitor);
  for (const words of ['Ishaan', LOOK.workspace, LOOK.email, 'june-menu']) expect(text).toContain(words);
  expect(text).toMatch(/\bmember\b/i);
  expect(text).not.toMatch(OTHERS);
  // It asked for this invitation, and for nothing of that workspace. All that's in one is behind /api/v1/workspaces.
  const asked = visitor.server.asked.map(({ method, path }) => `${method} ${path}`);
  const ofOthers = asked.filter((one) => /\/(workspaces|invitations)\b/.test(one));
  expect([...new Set(ofOthers)]).toEqual([`GET ${INVITATION}`]);
});

const without = ({ channel: _, ...rest }: InvitationLook): InvitationLook => rest;
test('SGN-3: an admin with no channel yet reads that, and no gap', async ({ visitor }) => {
  visitor.server.invitation = without({ ...LOOK, role: 'admin' });
  await visitor.openReady(JOIN);
  const text = await textOf(visitor);
  expect(text).toMatch(/\badmin\b/i);
  expect(text).not.toMatch(OTHERS);
});

test('SGN-3: a guest is told of the channel, and is promised no chat and no helpers', async ({ visitor }) => {
  // SPEC.md 5.1: "A guest gets no chat of their own, only their channels", and "can't start a helper".
  visitor.server.invitation = { ...LOOK, role: 'guest' };
  await visitor.openReady(JOIN);
  const text = await textOf(visitor);
  expect(text).toMatch(/\bguest\b/i);
  expect(text).toContain('june-menu');
  expect(text).not.toMatch(/A chat of your own|Helpers that work for you/);
});

for (const way of WAYS)
  test(`SGN-3: joining by ${way} carries the invitation`, async ({ visitor }) => {
    await visitor.openReady(JOIN);
    const { body, note } = await pressWay(visitor, PAGE, way);
    expect(note).toMatchObject({ invitation: TOKEN });
    if (way === 'link') expect(body.email).toBe(LOOK.email);
  });

test('SGN-3: who joins with a passkey is in first, then accepts once, and goes on', async ({ visitor }) => {
  await addPasskey(visitor.page);
  await visitor.openReady(JOIN);
  await visitor.at('Use a passkey').click();
  await expect(visitor.page).not.toHaveURL(/\/join\//);
  expect(new URL(visitor.page.url()).origin).toBe(HOME);
  const sent = visitor.server.sent().map(({ path, body }) => [path, body.answer]);
  expect(sent).toEqual([
    [PASSKEY_END, undefined],
    [INVITATION, 'accept'],
  ]);
});

test('SGN-3: "Say no" declines, and there is nothing left to join', async ({ visitor }) => {
  await visitor.openReady(JOIN);
  const before = await visitor.words();
  await visitor.at('Say no').click();
  await expect
    .poll(() => visitor.server.sent().map(({ path, body }) => [path, body.answer]))
    .toEqual([[INVITATION, 'decline']]);
  await visitor.newWords(before);
  for (const words of [PAGE.google, PAGE.apple, SEND]) await expect(visitor.at(words)).toHaveCount(0);
});

test('SGN-3: a "no" that did not arrive is not shown as said', async ({ visitor }) => {
  await visitor.openReady(JOIN);
  const before = await visitor.words();
  visitor.server.refuseOnce(INVITATION, 'line down');
  await visitor.at('Say no').click();
  await visitor.newWords(before);
  await expect(visitor.at('Say no'), 'it can be said again').toBeVisible();
  await visitor.at('Say no').click();
  await expect.poll(() => visitor.server.invitation, 'the second press arrives').toBeUndefined();
});

test('SGN-3: one that is over says so in the same words for every address, and offers no way in', async ({
  visitor,
}) => {
  const said: string[] = [];
  for (const path of [JOIN, '/join/never-there']) {
    visitor.server.invitation = undefined;
    await visitor.open(path);
    await expect.poll(() => textOf(visitor)).toMatch(/invitation/i);
    said.push(await textOf(visitor));
    for (const words of [PAGE.google, PAGE.apple, SEND, 'Say no']) await expect(visitor.at(words)).toHaveCount(0);
  }
  expect(said[1]).toBe(said[0]);
  expect(said[0]).not.toMatch(OTHERS);
  expect(said[0]).not.toMatch(/EXPIRED/);
  expect([...visitor.server.to(LINK), ...visitor.server.to(PROVIDER)]).toEqual([]);

  // A fault of ours is something else: the invitation may still be good.
  visitor.server.invitation = LOOK;
  visitor.server.refuseOnce(INVITATION, refused(500, 'INTERNAL'));
  await visitor.page.goto(`${HOME}${JOIN}`);
  await expect.poll(() => textOf(visitor), 'it says something').not.toMatch(/^(wiglaf)?$/);
  await visitor.page.waitForTimeout(300);
  const text = await textOf(visitor);
  expect(text).not.toBe(said[0]);
  expect(text).not.toMatch(OTHERS);
});
