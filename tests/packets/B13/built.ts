// What B13 builds, as its tests call it. This file is the one place that says so. What it doesn't name is the builder's own.
//
// packages/blocks/sign-in/manifest.ts
//   One BlockManifest, under any name: the block 'sign-in' with the pages /sign-in, /sign-up and /join/:token, each 'full'.
//   It has no commands and no items. Nobody is in yet, and what these pages ask for are routes of K03 (client.ts says so).
//
// packages/blocks/sign-in/web/index.tsx
//   export const screens: BlockScreens<FunctionComponent<PageProps>>, with those three pages.
//
// WAITING FOR THE USER, and written nowhere else in these tests:
// 1. By what door a page reaches the gateway. client.ts says "a component never fetches: it uses these four hooks", and the hooks
//    need somebody who is in. These tests look only at the requests that leave the browser, so they hold for any door.
// 2. Where a page learns which version of the terms and the privacy page counts. Only Me.mustAgree says it, to someone who is in.
//    Until that's settled the page is given `papers`, in that shape, only so that the tests can run.
// 3. What the page Invited may show. Its mockup has the day it ends, the invited person's name in the headline, and three people
//    with their roles. InvitationLook has none of these. No test asks for them, or for their absence when they're told. What the
//    tests do say: a page shows nothing that it wasn't told.
// What a page is given is PageProps below, and harness.tsx hands it over. Another answer changes those two, and server.ts when the
// page reads the versions itself. It changes no test.
//
// Apart from that a page stands alone. Nobody is signed in, so there is no client and no BlockKitProvider around it:
// - The token of an invitation is the last part of the page's own address.
// - The language is the browser's (I18-3), English for one we don't have. The time zone is the browser's too.
//
// What it asks goes to its own origin, at the addresses and with the fields of tests/packets/K03/ways.ts. server.ts has them all:
// - `metadata` of a link and `additionalData` of Google and Apple carry the Note of K03: { agreed, timeZone, invitation? }.
//   Pressing a way in is the yes to both papers that stand beside it, with links. So nothing starts before a press.
// - Each POST that isn't Better Auth's own has an Idempotency-Key.
// - On an invitation "Email me a link" needs no typing: the link goes to the address that was invited.
// - Someone who joins with a passkey is in first, and then the page accepts: POST /api/v1/invitations/:token { answer: 'accept' }.
//   "Say no" sends 'decline' there, from someone who needn't be in.
//
// Where it leads:
// - /sign-in?next=<address> is how the app sends someone here who wanted a page. They go there afterwards, if it's one of ours.
//   Without it, or when it isn't ours: '/'. Who is new goes to /welcome.
// - It leaves as a browser does, by the address, since the app starts afresh with the session.
// - A way in that fails comes back to errorCallbackURL with ?error=<code>, as Better Auth does. INVALID_TOKEN is a link that ran
//   out or was used: Better Auth 1.7 doesn't say which. The page then says so, with the word "link" in English, and a new one can
//   be asked for at once. From an invitation they come back to a page that still knows the invitation. No text of the address is
//   ever shown.
//
// Buttons, links and the field have the words of the mockups, and each link is an <a href>.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FunctionComponent } from 'react';
import type { BlockManifest, BlockScreens, Me } from '../../../packages/protocol/src/index.ts';

export type Papers = Me['mustAgree'];
export interface PageProps {
  papers: Papers;
}
export type SignInScreens = BlockScreens<FunctionComponent<PageProps>>;

const BLOCK = join(import.meta.dirname, '../../../packages/blocks/sign-in');
const notBuilt = (what: string): Error => new Error(`not built: B13. packages/blocks/sign-in/${what}`);
/** The path of a door, or "not built". */
export const doorAt = (door: 'manifest.ts' | 'web/index.tsx'): string => {
  const path = join(BLOCK, door);
  if (!existsSync(path)) throw notBuilt(`${door} isn't there`);
  return path;
};
const isManifest = (found: unknown): found is BlockManifest =>
  typeof found === 'object' && found !== null && 'pages' in found && 'commands' in found;
export const loadManifest = async (): Promise<BlockManifest> => {
  const door = (await import(/* @vite-ignore */ pathToFileURL(doorAt('manifest.ts')).href)) as Record<string, unknown>;
  const manifest = Object.values(door).find(isManifest);
  if (!manifest) throw notBuilt('manifest.ts gives no manifest');
  return manifest;
};
