// DAT-3: a pooled connection never carries a customer over.
// Runs 2,000 mixed transactions over a 5-connection pool with random application errors, SQL errors,
// statement timeouts, withSignIn, and withCatalog interleaved. Verifies no row of another workspace
// appears, and none of Dev's own rows from workspace B appear while inside workspace A (and vice versa).
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import { type Db, type DbTx, openDbPackage } from './built.ts';
import { APP_WEB_PASS, oncePostgres } from './pg.ts';

const DAT_3_SQL = join(import.meta.dirname, 'DAT-3.sql');
const pg = oncePostgres();

const WS_A = '00000000-0000-0000-0000-00000000030a' as WorkspaceId;
const WS_B = '00000000-0000-0000-0000-00000000030b' as WorkspaceId;
const WS_C = '00000000-0000-0000-0000-00000000030c' as WorkspaceId;
const ANU = '00000000-0000-0000-0000-0000000030a1' as UserId;
const DEV = '00000000-0000-0000-0000-0000000030a2' as UserId;
const BEN = '00000000-0000-0000-0000-0000000030c1' as UserId;

type Profile = {
  name: string;
  ws: WorkspaceId;
  user: UserId;
  slug: string;
  conn: string;
  key: string;
  tz: string;
  device: string;
  notif: string;
  helper: string;
};

const PROFILES: readonly Profile[] = [
  {
    name: 'A/Anu',
    ws: WS_A,
    user: ANU,
    slug: 'pool-a',
    conn: 'anu-in-A',
    key: 'openai-anu-A',
    tz: 'Asia/Kolkata',
    device: 'Anu-Mac-A',
    notif: 'item://tasks/task/anu-a',
    helper: 'Helper-A',
  },
  {
    name: 'A/Dev',
    ws: WS_A,
    user: DEV,
    slug: 'pool-a',
    conn: 'dev-in-A',
    key: 'openai-dev-A',
    tz: 'Asia/Kolkata',
    device: 'Dev-Mac-A',
    notif: 'item://tasks/task/dev-a',
    helper: 'Helper-A',
  },
  {
    name: 'B/Dev',
    ws: WS_B,
    user: DEV,
    slug: 'pool-b',
    conn: 'dev-in-B',
    key: 'openai-dev-B',
    tz: 'America/New_York',
    device: 'Dev-Mac-B',
    notif: 'item://tasks/task/dev-b',
    helper: 'Helper-B',
  },
  {
    name: 'C/Ben',
    ws: WS_C,
    user: BEN,
    slug: 'pool-c',
    conn: 'ben-in-C',
    key: 'openai-ben-C',
    tz: 'Europe/London',
    device: 'Ben-Mac-C',
    notif: 'item://tasks/task/ben-c',
    helper: 'Helper-C',
  },
];

const nextRand = (state: { seed: number }): number => {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 0x100000000;
};

type Snapshot = {
  role: string;
  ws: string | null;
  uid: string | null;
  slugs: string[];
  memWs: string[];
  conns: string[];
  keys: string[];
  tzs: string[];
  devices: string[];
  notifs: string[];
  helpers: string[];
};

const readSnapshot = async (tx: DbTx): Promise<Snapshot> => {
  const rows = await tx.raw<Snapshot>(`
    SELECT
      current_user AS role,
      app_ws()::text AS ws,
      app_user_id()::text AS uid,
      COALESCE((SELECT array_agg(slug ORDER BY slug) FROM workspaces), '{}') AS slugs,
      COALESCE((SELECT array_agg(DISTINCT workspace_id::text ORDER BY workspace_id::text) FROM memberships), '{}') AS "memWs",
      COALESCE((SELECT array_agg(account_label ORDER BY account_label) FROM vault_connections), '{}') AS conns,
      COALESCE((SELECT array_agg(provider ORDER BY provider) FROM user_byo_keys), '{}') AS keys,
      COALESCE((SELECT array_agg(time_zone ORDER BY time_zone) FROM user_settings), '{}') AS tzs,
      COALESCE((SELECT array_agg(name ORDER BY name) FROM devices), '{}') AS devices,
      COALESCE((SELECT array_agg(ref ORDER BY ref) FROM notifications), '{}') AS notifs,
      COALESCE((SELECT array_agg(name ORDER BY name) FROM helpers), '{}') AS helpers
  `);
  const snap = rows[0];
  if (!snap) throw new Error('snapshot query returned no row');
  return snap;
};

const snapshotFault = (snap: Snapshot, p: Profile): string | null => {
  const checks: [string, unknown, unknown][] = [
    ['role', snap.role, 'app_rw'],
    ['ws', snap.ws, p.ws],
    ['uid', snap.uid, p.user],
    ['slugs', snap.slugs, [p.slug]],
    ['memWs', snap.memWs, [p.ws]],
    ['conns', snap.conns, [p.conn]],
    ['keys', snap.keys, [p.key]],
    ['tzs', snap.tzs, [p.tz]],
    ['devices', snap.devices, [p.device]],
    ['notifs', snap.notifs, [p.notif]],
    ['helpers', snap.helpers, [p.helper]],
  ];
  for (const [label, got, want] of checks) {
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      return `${p.name} ${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`;
    }
  }
  return null;
};

type Counts = {
  total: number;
  devInA: number;
  devInB: number;
  signIns: number;
  catalogs: number;
  appErrors: number;
  sqlErrors: number;
  timeouts: number;
  leaks: string[];
};

const runFaultyTx = async (db: Db, p: Profile, kind: 'app' | 'sql' | 'timeout', counts: Counts): Promise<void> => {
  try {
    await db.withWorkspace(p.ws, p.user, async (tx) => {
      if (kind === 'app') {
        await tx.raw('SELECT 1');
        throw new Error('planted app failure');
      }
      if (kind === 'sql') {
        await tx.raw('SELECT 1 / 0');
        return;
      }
      await tx.raw("SET LOCAL statement_timeout = '15ms'");
      await tx.raw('SELECT pg_sleep(0.15)');
    });
    counts.leaks.push(`${p.name} ${kind} fault did not reject`);
  } catch {
    if (kind === 'app') counts.appErrors += 1;
    else if (kind === 'sql') counts.sqlErrors += 1;
    else counts.timeouts += 1;
  }
};

const runSignInStep = async (db: Db, counts: Counts): Promise<void> => {
  counts.signIns += 1;
  const rows = await db.withSignIn((tx) =>
    tx.raw<{ role: string; n: string }>('SELECT current_user AS role, count(*)::text AS n FROM auth_sessions'),
  );
  if (rows[0]?.role !== 'app_auth' || Number(rows[0]?.n) !== 2) {
    counts.leaks.push(`withSignIn got ${JSON.stringify(rows[0])}`);
  }
};

const runCatalogStep = async (db: Db, counts: Counts): Promise<void> => {
  counts.catalogs += 1;
  const rows = await db.withCatalog((tx) =>
    tx.raw<{ role: string; n: string }>('SELECT current_user AS role, count(*)::text AS n FROM marketplace_items'),
  );
  if (rows[0]?.role !== 'app_catalog' || Number(rows[0]?.n) !== 1) {
    counts.leaks.push(`withCatalog got ${JSON.stringify(rows[0])}`);
  }
};

const runWorkspaceStep = async (db: Db, p: Profile, counts: Counts): Promise<void> => {
  if (p.name === 'A/Dev') counts.devInA += 1;
  if (p.name === 'B/Dev') counts.devInB += 1;
  const snap = await db.withWorkspace(p.ws, p.user, readSnapshot);
  const fault = snapshotFault(snap, p);
  if (fault) counts.leaks.push(fault);
};

const runStep = async (db: Db, roll: number, counts: Counts): Promise<void> => {
  counts.total += 1;
  if (roll < 0.04) return runSignInStep(db, counts);
  if (roll < 0.08) return runCatalogStep(db, counts);
  const idx = Math.min(PROFILES.length - 1, Math.floor((roll * 1000) % PROFILES.length));
  const p = PROFILES[idx] ?? PROFILES[0];
  if (!p) return;
  if (roll < 0.12) return runFaultyTx(db, p, 'app', counts);
  if (roll < 0.15) return runFaultyTx(db, p, 'sql', counts);
  if (roll < 0.175) return runFaultyTx(db, p, 'timeout', counts);
  return runWorkspaceStep(db, p, counts);
};

describe('DAT-3', () => {
  it('runs 2,000 mixed transactions over 5 connections with errors and timeouts and 0 leaks', async () => {
    const { createDb, migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl, appWebUrl } = server.createDb('dat3_pool');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const seeded = server.psqlFile(name, DAT_3_SQL);
    expect(seeded.ok, seeded.out).toBe(true);
    expect(seeded.out).toContain('ok DAT-3');

    const db = createDb({ connectionString: appWebUrl, max: 5 });
    const counts: Counts = {
      total: 0,
      devInA: 0,
      devInB: 0,
      signIns: 0,
      catalogs: 0,
      appErrors: 0,
      sqlErrors: 0,
      timeouts: 0,
      leaks: [],
    };
    const prng = { seed: 20270102 };
    const rolls = Array.from({ length: 2000 }, () => nextRand(prng));
    let cursor = 0;

    try {
      const worker = async (): Promise<void> => {
        while (cursor < rolls.length) {
          const i = cursor;
          cursor += 1;
          await runStep(db, rolls[i] ?? 0.5, counts);
        }
      };
      await Promise.all(Array.from({ length: 25 }, worker));

      expect(counts.leaks).toEqual([]);
      expect(counts.total).toBe(2000);
      expect(counts.devInA).toBeGreaterThan(200);
      expect(counts.devInB).toBeGreaterThan(200);
      expect(counts.signIns).toBeGreaterThan(20);
      expect(counts.catalogs).toBeGreaterThan(20);
      expect(counts.appErrors).toBeGreaterThan(20);
      expect(counts.sqlErrors).toBeGreaterThan(20);
      expect(counts.timeouts).toBeGreaterThan(10);

      // A null workspace/user transaction after all 2,000 sees 0 customer rows
      const empty = await db.withWorkspace(null, null, (tx) =>
        tx.raw<{ n: string }>('SELECT count(*)::text AS n FROM vault_connections'),
      );
      expect(Number(empty[0]?.n)).toBe(0);
    } finally {
      await db.close();
    }
  }, 90_000);
});
