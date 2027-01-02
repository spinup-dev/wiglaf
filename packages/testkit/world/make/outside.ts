// What someone has who doesn't work at Lantern: nothing of it. An invitation tells who invites, and into what.
import type { Billing, Helper, Member, UsageMonth, UserId, WorkspaceId } from '../../../protocol/src/index.ts';
import { momentOf, spanOf } from '../clock.ts';
import type { Story } from '../story.ts';
import { bytesOf } from './usage.ts';

/** Their own workspace, which the first sign-in makes. An address that nobody can have, because the story has none. */
export const NEW_WORKSPACE = 'ws_new' as WorkspaceId;
export const makeNewcomer = (name: string): Member => ({
  id: 'user_new' as UserId,
  name,
  email: 'new@example.invalid',
  role: 'owner',
});

/** The page of an invitation shows who works there, and no address. */
export const asInvited = ({ id, name, role }: Member): Member => ({ id, name, email: '', role });

/** The five as they come: with no account, and without what Meera told them. */
export const asNew = (helper: Helper): Helper => ({ ...helper, instructions: helper.job, connections: [] });

/** Nothing used, on the free plan. The story doesn't tell how much money that plan may spend, so it says none. */
export const makeNoUsage = ({ spend, plans: { Free } }: Story): UsageMonth => ({
  month: '2027-01',
  resetsAt: momentOf(spend.resets),
  models: { usd: 0, cap: 0, ownKeysUsd: 0 },
  today: { usd: 0, cap: 0 },
  taskCap: 0,
  privateMessages: { used: 0, cap: Free.privateMessages },
  computerMs: { used: 0, cap: spanOf(Free.computer) },
  browserMs: { used: 0, cap: spanOf(Free.browser) },
  storageBytes: { used: 0, cap: bytesOf(Free.files) },
  madeApps: { used: 0, cap: Free.madeApps },
  days: [],
});

export const NO_BILLING: Billing = {
  plan: 'free',
  seats: 1,
  seatsUsed: 1,
  status: 'none',
  monthUsd: 0,
  receipts: [],
};
