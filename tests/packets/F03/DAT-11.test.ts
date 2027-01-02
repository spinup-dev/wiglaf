// DAT-11: what is one person's own stays theirs inside a workspace too.
// Proves both at SQL level (DAT-11.sql) and through packages/db's withWorkspace(ws, user, fn) door
// that a colleague in the same workspace reads 0 rows of private connections, keys, notices, settings, and devices.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import { openDbPackage } from './built.ts';
import { APP_WEB_PASS, oncePostgres } from './pg.ts';

const DAT_11_SQL = join(import.meta.dirname, 'DAT-11.sql');
const WS = '00000000-0000-0000-0000-00000000011a' as WorkspaceId;
const ANU = '00000000-0000-0000-0000-0000000011a1' as UserId;
const DEV = '00000000-0000-0000-0000-0000000011a2' as UserId;
const pg = oncePostgres();

const PRIVATE_TABLES = ['vault_connections', 'user_byo_keys', 'notifications', 'user_settings', 'devices'] as const;

describe('DAT-11', () => {
  it('enforces per-person isolation inside a workspace via DAT-11.sql', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('dat11_sql');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const ran = server.psqlFile(name, DAT_11_SQL);
    expect(ran.ok, ran.out).toBe(true);
    expect(ran.out).toContain('ok DAT-11');
  }, 60_000);

  it('enforces per-person isolation through withWorkspace(ws, user, fn)', async () => {
    const { createDb, migrate } = await openDbPackage();
    const server = pg();
    const { ownerUrl, appWebUrl } = server.createDb('dat11_door');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const db = createDb({ connectionString: appWebUrl, max: 4 });
    try {
      await db.withSignIn(async (tx) => {
        await tx.raw(
          "INSERT INTO users (id, email, display_name) VALUES ($1, 'anu-d11@x.test', 'Anu'), ($2, 'dev-d11@x.test', 'Dev')",
          [ANU, DEV],
        );
      });

      await db.withWorkspace(WS, ANU, async (tx) => {
        await tx.raw(
          "INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES ($1, 'd11-door', 'D11', 'team', 20, 5, 2, $2)",
          [WS, ANU],
        );
        await tx.raw(
          "INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'admin')",
          [WS, ANU, DEV],
        );
        await tx.raw(
          "INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token) VALUES ($1, $2, 'private', 'gmail', 'anu@x.test', 'e1', '\\x01')",
          [WS, ANU],
        );
        await tx.raw(
          "INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key) VALUES ($1, $2, false, 'openai', '\\x01')",
          [WS, ANU],
        );
        await tx.raw(
          "INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key) VALUES ($1, $2, 'needs_you', 'item://tasks/task/1', 'd1')",
          [WS, ANU],
        );
        await tx.raw("INSERT INTO user_settings (workspace_id, user_id, time_zone) VALUES ($1, $2, 'Asia/Kolkata')", [
          WS,
          ANU,
        ]);
        await tx.raw(
          "INSERT INTO devices (workspace_id, user_id, kind, name, public_key) VALUES ($1, $2, 'companion', 'Anu Mac', '\\x01')",
          [WS, ANU],
        );
      });

      // Anu reads 1 row from each private table
      await db.withWorkspace(WS, ANU, async (tx) => {
        for (const table of PRIVATE_TABLES) {
          const rows = await tx.raw<{ n: string }>(`SELECT count(*)::text AS n FROM ${table}`);
          expect(Number(rows[0]?.n), `Anu should read 1 row from ${table}`).toBe(1);
        }
      });

      // Colleague Dev in the same workspace reads 0 rows from each private table
      await db.withWorkspace(WS, DEV, async (tx) => {
        for (const table of PRIVATE_TABLES) {
          const rows = await tx.raw<{ n: string }>(`SELECT count(*)::text AS n FROM ${table}`);
          expect(Number(rows[0]?.n), `Dev should read 0 rows from ${table}`).toBe(0);
        }
      });

      // With workspace set and user = null, 0 private rows are visible
      await db.withWorkspace(WS, null, async (tx) => {
        for (const table of PRIVATE_TABLES) {
          const rows = await tx.raw<{ n: string }>(`SELECT count(*)::text AS n FROM ${table}`);
          expect(Number(rows[0]?.n), `null user should read 0 rows from ${table}`).toBe(0);
        }
      });
    } finally {
      await db.close();
    }
  }, 60_000);
});
