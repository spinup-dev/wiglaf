// KIT-3: The Lantern Events workspace is the same, byte for byte, each time it's made.
//
// Built in packages/testkit/world/index.ts:
//   makeLanternWorld(options?: { at?: Millis; as?: string | null }): LanternWorld
//
// - Default clock: Tuesday, January 5, 2027, 9:10 AM in Asia/Kolkata, as 'Meera'.
// - Built purely from design/story.json (adds nothing invented outside it).
// - Advancing `at` moves the clock and includes events up to `at` (and excludes future events).
// - Every call with the same options returns a fresh object whose serialized bytes (JSON.stringify and canonicalize)
//   are identical byte for byte, with deterministic IDs and Refs.
import { describe, expect, it } from 'vitest';
import { canonicalize } from '../../../packages/protocol/src/index.ts';
import { DEFAULT_AT, loadScreens, worldDoor } from './built.ts';

const SCREENS = loadScreens();
const UNIQUE_TIMES = [...new Set(SCREENS.map((s) => s.at))].sort();
const UNIQUE_CLOCKS: [at: string, as: string | null][] = [
  ...new Map(SCREENS.map((s) => [`${s.at}|${String(s.as)}`, [s.at, s.as] as [string, string | null]])).values(),
];

const toBytes = (value: unknown): [raw: string, canonical: string] => [JSON.stringify(value), canonicalize(value)];

describe('KIT-3', () => {
  it('makes the default 9:10 AM Kolkata workspace identically byte for byte', async () => {
    const { makeLanternWorld } = await worldDoor();
    const first = makeLanternWorld({ at: DEFAULT_AT, as: 'Meera' });
    const second = makeLanternWorld({ at: DEFAULT_AT, as: 'Meera' });
    const implicit = makeLanternWorld();

    expect(toBytes(first)).toEqual(toBytes(second));
    expect(toBytes(implicit)).toEqual(toBytes(first));
  });

  it('builds real Lantern Events data from design/story.json at 9:10 AM', async () => {
    const { makeLanternWorld } = await worldDoor();
    const world = makeLanternWorld({ at: DEFAULT_AT, as: 'Meera' });

    expect(world.workspace.name).toBe('Lantern Events');
    expect(world.workspace.timeZone).toBe('Asia/Kolkata');
    expect(world.workspace.plan).toBe('team');
    expect(world.workspace.at).toBe(DEFAULT_AT);

    expect(world.people.map((p) => p.name)).toEqual(expect.arrayContaining(['Meera Nair', 'Dev Shah', 'Lina Roy']));
    expect(world.invitations.some((i) => i.email === 'kabir@lantern.example')).toBe(true);
    expect(world.helpers.map((h) => h.name)).toEqual(
      expect.arrayContaining(['Scout', 'Fixer', 'Ledger', 'Quill', 'Desk']),
    );

    const openTasks = world.tasks.filter((t) => t.status !== 'suggested' && t.status !== 'resolved');
    expect(openTasks).toHaveLength(9);

    const badgeApproval = world.approvals.find(
      (a) => a.status === 'pending' && a.recipients.some((r) => r.address === 'kiran@northgate.example'),
    );
    expect(badgeApproval).toBeDefined();
    expect(badgeApproval?.recipients).toHaveLength(3);
    expect(badgeApproval?.expiresAt).toBe(Date.parse('2027-01-05T12:00:00+05:30'));

    expect(world.billing.plan).toBe('team');
    expect(world.billing.trial?.plan).toBe('company');
    expect(world.usage.today.usd).toBeCloseTo(1.84, 2);
    expect(world.usage.today.cap).toBe(5);
    expect(world.usage.models.usd).toBeCloseTo(9.4, 2);
    expect(world.usage.models.cap).toBe(20);
    expect(world.usage.taskCap).toBe(2);

    expect(world.connections.filter((c) => c.status === 'active')).toHaveLength(4);
    expect(world.connections.some((c) => c.name === 'Slack' && c.status === 'signed_out')).toBe(true);
    expect(world.files.map((f) => f.title)).toEqual(
      expect.arrayContaining(['Venue comparison', 'March launch budget', 'Guest sign-up page', 'Launch story']),
    );

    // No future mail from after 9:10 AM appears at 9:10 AM.
    expect(world.mail.every((m) => m.at <= DEFAULT_AT)).toBe(true);
    expect(Object.keys(world.items).length).toBeGreaterThan(20);
    for (const ref of Object.keys(world.items)) {
      expect(ref).toMatch(/^item:\/\/[^/]+\/[^/]+\/[^/]+$/);
    }
  });

  it.each(UNIQUE_TIMES)('is byte-for-byte identical at screen time %s', async (iso) => {
    const { makeLanternWorld } = await worldDoor();
    const at = Date.parse(iso);
    expect(toBytes(makeLanternWorld({ at }))).toEqual(toBytes(makeLanternWorld({ at })));
  });

  it.each(UNIQUE_CLOCKS)('is byte-for-byte identical for (%s, as=%s)', async (iso, as) => {
    const { makeLanternWorld } = await worldDoor();
    const at = Date.parse(iso);
    expect(toBytes(makeLanternWorld({ at, as }))).toEqual(toBytes(makeLanternWorld({ at, as })));
  });

  it('advances the workspace along theDay when the clock moves', async () => {
    const { makeLanternWorld } = await worldDoor();
    const at0910 = makeLanternWorld({ at: Date.parse('2027-01-05T09:10:00+05:30'), as: 'Meera' });
    const at0935 = makeLanternWorld({ at: Date.parse('2027-01-05T09:35:00+05:30'), as: 'Meera' });
    const at1140Dev = makeLanternWorld({ at: Date.parse('2027-01-05T11:40:00+05:30'), as: 'Dev' });
    const at1752Dev = makeLanternWorld({ at: Date.parse('2027-01-05T17:52:00+05:30'), as: 'Dev' });
    const atFri1048 = makeLanternWorld({ at: Date.parse('2027-01-08T10:48:00+05:30'), as: 'Meera' });

    expect(canonicalize(at0910)).not.toBe(canonicalize(at0935));
    expect(canonicalize(at0935)).not.toBe(canonicalize(atFri1048));

    // Kiran's 09:31 reply appears by 09:35, not at 09:10.
    const hasKiranReply = (w: typeof at0910) =>
      w.mail.some(
        (m) => m.subject.includes('Re: Badges for March 14') && m.at === Date.parse('2027-01-05T09:31:00+05:30'),
      );
    expect(hasKiranReply(at0910)).toBe(false);
    expect(hasKiranReply(at0935)).toBe(true);

    // Dev has a pending approval at 11:40 (put sign-up fix live) and at 17:52 (roll back to morning version).
    expect(at1140Dev.approvals.some((a) => a.status === 'pending')).toBe(true);
    expect(at1752Dev.approvals.some((a) => a.status === 'pending')).toBe(true);

    // Anu's Friday 09:10 side-gate email appears by Friday 10:48, not on Tuesday.
    const hasAnuMail = (w: typeof at0910) => w.mail.some((m) => m.from.includes('Anu') && m.subject === 'Friday');
    expect(hasAnuMail(at0910)).toBe(false);
    expect(hasAnuMail(atFri1048)).toBe(true);
  });

  it('returns an isolated snapshot so mutating one copy does not change the next', async () => {
    const { makeLanternWorld } = await worldDoor();
    const first = makeLanternWorld({ at: DEFAULT_AT, as: 'Meera' });
    const snapshot = canonicalize(first);

    (first.workspace as { name: string }).name = 'Tampered';
    (first.tasks as unknown[]).length = 0;

    const second = makeLanternWorld({ at: DEFAULT_AT, as: 'Meera' });
    expect(canonicalize(second)).toBe(snapshot);
  });
});
