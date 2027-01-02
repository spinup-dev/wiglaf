// DAT-5: migrations only add, in two steps when something must go.
// Proves the last release's app workload (DAT-5.sql, written against 0001_init.sql) still runs
// on the current schema both after a live upgrade from 0001 and on a fresh full migrate,
// and proves that planted non-additive migrations (dropping a column or adding NOT NULL without default) fail.
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE, openDbPackage } from './built.ts';
import { APP_WEB_PASS, oncePostgres } from './pg.ts';

const SQL_DIR = join(HERE, 'contracts/postgres');
const DAT_5_SQL = join(import.meta.dirname, 'DAT-5.sql');
const pg = oncePostgres();

const withMigrationsDir = async (
  extra: Record<string, string>,
  onlyFirst: boolean,
  fn: (dir: string) => Promise<void>,
): Promise<void> => {
  const dir = mkdtempSync(join(tmpdir(), 'f03-dat5-'));
  try {
    const base = readdirSync(SQL_DIR)
      .filter((f) => f.endsWith('.sql') && !f.startsWith('test_'))
      .sort();
    const picked = onlyFirst ? base.slice(0, 1) : base;
    for (const file of picked) cpSync(join(SQL_DIR, file), join(dir, file));
    for (const [name, body] of Object.entries(extra)) writeFileSync(join(dir, name), body);
    await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

describe('DAT-5', () => {
  it('upgrades from 0001_init.sql to the latest schema without breaking the last release app', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('dat5_upgrade');

    // Step 1: apply ONLY the previous release (0001_init.sql) and run its app workload
    await withMigrationsDir({}, true, async (v1Dir) => {
      const v1 = await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS, migrationsDir: v1Dir });
      expect(v1.applied).toHaveLength(1);
    });
    const before = server.psqlFile(name, DAT_5_SQL);
    expect(before.ok, before.out).toBe(true);
    expect(before.out).toContain('ok DAT-5');

    // Step 2: upgrade in place to all migrations in contracts/postgres/
    const upgraded = await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });
    expect(upgraded.applied.length).toBeGreaterThanOrEqual(1);

    // Step 3: existing v1 row survived with new columns defaulted, and v1 app still runs cleanly
    const kept = server.psql(
      name,
      "DO $$ BEGIN ASSERT (SELECT count(*) FROM workspaces WHERE instructions = 'be concise' AND allow_free_models = true) = 1; END $$;",
    );
    expect(kept.ok, kept.out).toBe(true);

    const after = server.psqlFile(name, DAT_5_SQL);
    expect(after.ok, after.out).toBe(true);
    expect(after.out).toContain('ok DAT-5');
  }, 60_000);

  it('allows an additive migration (new column with a default)', async () => {
    const { migrate } = await openDbPackage();
    const server = pg();
    const { name, ownerUrl } = server.createDb('dat5_additive');

    await withMigrationsDir(
      { '0099_additive.sql': "ALTER TABLE workspaces ADD COLUMN extra_note TEXT NOT NULL DEFAULT '';\n" },
      false,
      async (dir) => {
        await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS, migrationsDir: dir });
      },
    );

    const ran = server.psqlFile(name, DAT_5_SQL);
    expect(ran.ok, ran.out).toBe(true);
    expect(ran.out).toContain('ok DAT-5');
  }, 60_000);

  it.each([
    ['drops a column used by the last release', '0099_drop.sql', 'ALTER TABLE workspaces DROP COLUMN instructions;\n'],
    [
      'adds a NOT NULL column without a default',
      '0099_notnull.sql',
      'ALTER TABLE workspaces ADD COLUMN required_v2 TEXT NOT NULL;\n',
    ],
  ])(
    'fails the last release workload when a planted migration %s',
    async (_, file, sql) => {
      const { migrate } = await openDbPackage();
      const server = pg();
      const { name, ownerUrl } = server.createDb(`dat5_${file.replace(/\W+/g, '_')}`);

      await withMigrationsDir({ [file]: sql }, false, async (dir) => {
        await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS, migrationsDir: dir });
      });

      const ran = server.psqlFile(name, DAT_5_SQL);
      expect(ran.ok).toBe(false);
    },
    60_000,
  );
});
