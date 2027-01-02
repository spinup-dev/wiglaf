// DAT-2: every table with a workspace_id has a forced row rule.
// Runs contracts/postgres/test_0001.sql and DAT-2.sql on a database built by packages/db's migrate(),
// and proves a planted table without a forced row rule makes both fail.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE, openDbPackage } from './built.ts';
import { APP_WEB_PASS, oncePostgres } from './pg.ts';

const TEST_0001 = join(HERE, 'contracts/postgres/test_0001.sql');
const DAT_2_SQL = join(import.meta.dirname, 'DAT-2.sql');
const pg = oncePostgres();

describe('DAT-2', () => {
  it('migrates cleanly, is idempotent, and passes test_0001.sql and DAT-2.sql', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('dat2_clean');

    const first = await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });
    expect(first.applied.length).toBeGreaterThanOrEqual(2);

    const second = await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });
    expect(second.applied).toEqual([]);

    const check = server.psqlFile(name, DAT_2_SQL);
    expect(check.ok, check.out).toBe(true);
    expect(check.out).toContain('ok DAT-2');

    const contract = server.psqlFile(name, TEST_0001);
    expect(contract.ok, contract.out).toBe(true);
    expect(contract.out).toContain('ok 1 every table with a workspace has a forced rule');
    expect(contract.out).toContain('ok 35 a deleted person is gone');
  }, 60_000);

  it('refuses bare app_web queries when no role was taken', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('dat2_app_web');
    await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

    const bare = server.psql(name, 'SELECT count(*) FROM workspaces;', 'app_web');
    expect(bare.ok).toBe(false);
    expect(bare.out).toMatch(/permission denied/i);
  }, 60_000);

  it.each([
    ['no RLS at all', 'CREATE TABLE planted_open (id UUID PRIMARY KEY, workspace_id UUID NOT NULL);', 'planted_open'],
    [
      'RLS enabled with policy but not forced',
      'CREATE TABLE planted_unforced (id UUID PRIMARY KEY, workspace_id UUID NOT NULL); ALTER TABLE planted_unforced ENABLE ROW LEVEL SECURITY; CREATE POLICY p ON planted_unforced USING (workspace_id = app_ws());',
      'planted_unforced',
    ],
    [
      'RLS enabled and forced but no policy',
      'CREATE TABLE planted_nopolicy (id UUID PRIMARY KEY, workspace_id UUID NOT NULL); ALTER TABLE planted_nopolicy ENABLE ROW LEVEL SECURITY; ALTER TABLE planted_nopolicy FORCE ROW LEVEL SECURITY;',
      'planted_nopolicy',
    ],
  ])(
    'fails when a planted table has %s',
    async (_, ddl, tableName) => {
      const { migrate } = await openDbPackage();
      const server = pg();
      const { name, ownerUrl } = server.createDb(`dat2_${tableName}`);
      await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });

      const planted = server.psql(name, ddl);
      expect(planted.ok, planted.out).toBe(true);

      const check = server.psqlFile(name, DAT_2_SQL);
      expect(check.ok).toBe(false);
      expect(check.out).toContain(tableName);

      const contract = server.psqlFile(name, TEST_0001);
      expect(contract.ok).toBe(false);
      expect(contract.out).toContain(tableName);
    },
    60_000,
  );
});
