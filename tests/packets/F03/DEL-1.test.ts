// DEL-1: the database lets go of a workspace and of a person.
// Proves with a row in every table that delete_workspace(job) leaves none, delete_person(job) leaves
// the workspace's rows with no name on them, and app_rw cannot delete workspaces or users by itself.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import { openDbPackage } from './built.ts';
import { APP_WEB_PASS, oncePostgres } from './pg.ts';

const DEL_1_SQL = join(import.meta.dirname, 'DEL-1.sql');
const WS = '00000000-0000-0000-0000-00000000de1a' as WorkspaceId;
const ANU = '00000000-0000-0000-0000-00000000de11' as UserId;
const JOB_WS = '00000000-0000-0000-0000-00000000de91';
const JOB_ANU = '00000000-0000-0000-0000-00000000de92';
const pg = oncePostgres();

describe('DEL-1', () => {
  it('deletes a workspace across every table and anonymizes a deleted person via DEL-1.sql', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('del1_sql');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const ran = server.psqlFile(name, DEL_1_SQL);
    expect(ran.ok, ran.out).toBe(true);
    expect(ran.out).toContain('ok DEL-1');
  }, 60_000);

  it('blocks direct deletes through app_rw and app_auth, and runs delete_workspace/delete_person via withWorkspace', async () => {
    const { createDb, migrate } = await openDbPackage();
    const server = pg();
    const { ownerUrl, appWebUrl } = server.createDb('del1_door');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const db = createDb({ connectionString: appWebUrl, max: 4 });
    try {
      await db.withSignIn(async (tx) => {
        await tx.raw("INSERT INTO users (id, email, display_name) VALUES ($1, 'anu-del-door@x.test', 'Anu')", [ANU]);
      });

      await db.withWorkspace(WS, ANU, async (tx) => {
        await tx.raw(
          "INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES ($1, 'del-door', 'Del Door', 'personal', 10, 5, 2, $2)",
          [WS, ANU],
        );
        await tx.raw("INSERT INTO memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner')", [WS, ANU]);
        await tx.raw(
          "INSERT INTO deletion_jobs (id, workspace_id, asked_by, parts_done) VALUES ($1, $2, $3, '{sites,computers,actors,files,search}')",
          [JOB_WS, WS, ANU],
        );
      });

      // app_rw cannot DELETE FROM workspaces or users by itself
      await expect(
        db.withWorkspace(WS, ANU, (tx) => tx.raw('DELETE FROM workspaces WHERE id = $1', [WS])),
      ).rejects.toThrow(/permission denied/i);

      await expect(db.withWorkspace(WS, ANU, (tx) => tx.raw('DELETE FROM users WHERE id = $1', [ANU]))).rejects.toThrow(
        /permission denied/i,
      );

      // app_auth also cannot DELETE FROM users by itself
      await expect(db.withSignIn((tx) => tx.raw('DELETE FROM users WHERE id = $1', [ANU]))).rejects.toThrow(
        /permission denied/i,
      );

      // delete_workspace(job) succeeds through withWorkspace and removes the workspace
      await db.withWorkspace(WS, ANU, async (tx) => {
        await tx.raw('SELECT delete_workspace($1)', [JOB_WS]);
      });

      const remainingWs = await db.withWorkspace(WS, ANU, (tx) =>
        tx.raw<{ id: string }>('SELECT id FROM workspaces WHERE id = $1', [WS]),
      );
      expect(remainingWs).toEqual([]);

      // delete_person(job) succeeds once the person is in no workspace
      await db.withWorkspace(null, ANU, async (tx) => {
        await tx.raw(
          "INSERT INTO deletion_jobs (id, person_id, asked_by, parts_done) VALUES ($1, $2, $2, '{sites,computers,actors,files,search}')",
          [JOB_ANU, ANU],
        );
        await tx.raw('SELECT delete_person($1)', [JOB_ANU]);
      });

      const remainingUser = await db.withSignIn((tx) =>
        tx.raw<{ id: string }>('SELECT id FROM users WHERE id = $1', [ANU]),
      );
      expect(remainingUser).toEqual([]);
    } finally {
      await db.close();
    }
  }, 60_000);
});
