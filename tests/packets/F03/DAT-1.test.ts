// DAT-1: all database work goes through withWorkspace(ws, user, fn), withSignIn(fn), withCatalog(fn),
// or the SQL lookup functions. Importing the pool anywhere outside packages/db fails the build,
// and so does withSignIn outside services/gateway/src/auth/, and withCatalog outside packages/scanner/ and apps/desk/.
//
// Function to build in packages/db/rules/index.ts: dbFaults(files: Record<string, string>): string[]
// Each fault begins with "path:line" and names what broke DAT-1.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesIn, fileWith, LINE } from '../F05/built.ts';
import { HERE, openDbPackage, openDbRules } from './built.ts';

const faultsIn = async (file: string, text: string): Promise<string[]> =>
  (await openDbRules()).dbFaults({ [file]: text });

const PLANTS: [what: string, file: string, line: string][] = [
  ['pg in a gateway route', 'services/gateway/src/routes/tasks.ts', "import { Pool } from 'pg';"],
  ['postgres client in a package', 'packages/memory/adapters/store.ts', "import postgres from 'postgres';"],
  ['neon driver in an actor', 'services/actors/src/agent/turn.ts', "import { neon } from '@neondatabase/serverless';"],
  ['dynamic import of pg', 'packages/audit/adapters/log.ts', "export const load = () => import('pg');"],
  ['pool import from @app/db', 'services/gateway/src/routes/tasks.ts', "import { pool } from '@app/db';"],
  ['createPool import from @app/db', 'packages/budget/adapters/money.ts', "import { createPool } from '@app/db';"],
  ['getPool import from @app/db', 'packages/files/adapters/store.ts', "import { getPool } from '@app/db';"],
  ['subpath pool import from @app/db', 'packages/memory/adapters/store.ts', "import { pool } from '@app/db/pool';"],
  ['pool re-export outside packages/db', 'services/gateway/src/routes/db.ts', "export { pool } from '@app/db';"],
  ['withSignIn in a gateway route', 'services/gateway/src/routes/tasks.ts', "import { withSignIn } from '@app/db';"],
  ['withSignIn in packages/access', 'packages/access/adapters/roles.ts', "import { withSignIn } from '@app/db';"],
  ['withSignIn in an actor', 'services/actors/src/agent/turn.ts', "import { withSignIn } from '@app/db';"],
  ['withSignIn re-export in a route', 'services/gateway/src/routes/auth.ts', "export { withSignIn } from '@app/db';"],
  [
    'calling db.withSignIn in a gateway route',
    'services/gateway/src/routes/tasks.ts',
    'export const run = (db: { withSignIn: (fn: () => void) => void }) => db.withSignIn(() => {});',
  ],
  [
    'withCatalog in a gateway route',
    'services/gateway/src/routes/catalog.ts',
    "import { withCatalog } from '@app/db';",
  ],
  ['withCatalog in packages/plugins', 'packages/plugins/adapters/install.ts', "import { withCatalog } from '@app/db';"],
  ['withCatalog in apps/web', 'apps/web/src/catalog.ts', "import { withCatalog } from '@app/db';"],
  ['withCatalog in an actor', 'services/actors/src/agent/turn.ts', "import { withCatalog } from '@app/db';"],
  [
    'withCatalog re-export in a package',
    'packages/plugins/adapters/catalog.ts',
    "export { withCatalog } from '@app/db';",
  ],
  [
    'calling db.withCatalog in packages/plugins',
    'packages/plugins/adapters/install.ts',
    'export const run = (db: { withCatalog: (fn: () => void) => void }) => db.withCatalog(() => {});',
  ],
];

const HONEST: [what: string, file: string, line: string][] = [
  [
    'withWorkspace in a gateway route',
    'services/gateway/src/routes/tasks.ts',
    "import { withWorkspace } from '@app/db';",
  ],
  ['withWorkspace in a package', 'packages/memory/adapters/store.ts', "import { withWorkspace } from '@app/db';"],
  ['withSignIn inside gateway auth', 'services/gateway/src/auth/sessions.ts', "import { withSignIn } from '@app/db';"],
  [
    'calling db.withSignIn inside gateway auth',
    'services/gateway/src/auth/sessions.ts',
    'export const run = (db: { withSignIn: (fn: () => void) => void }) => db.withSignIn(() => {});',
  ],
  [
    'withCatalog inside packages/scanner',
    'packages/scanner/adapters/scan.ts',
    "import { withCatalog } from '@app/db';",
  ],
  ['withCatalog inside apps/desk', 'apps/desk/src/reports.ts', "import { withCatalog } from '@app/db';"],
  [
    'calling db.withCatalog inside apps/desk',
    'apps/desk/src/reports.ts',
    'export const run = (db: { withCatalog: (fn: () => void) => void }) => db.withCatalog(() => {});',
  ],
  ['pg inside packages/db', 'packages/db/adapters/pool.ts', "import { Pool } from 'pg';"],
  ['pg inside packages/testkit', 'packages/testkit/db.ts', "import { Pool } from 'pg';"],
  [
    'a comment naming withSignIn and withCatalog',
    'services/gateway/src/routes/tasks.ts',
    '// Use withWorkspace, not withSignIn or withCatalog or pg.',
  ],
];

describe('DAT-1', () => {
  it('finds nothing wrong in the code of this repo', async () => {
    const { dbFaults } = await openDbRules();
    const files = filesIn('apps', 'packages', 'services', 'products');
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(dbFaults(files)).toEqual([]);
  });

  it('does not export a raw pool from packages/db, and layers.cjs enforces only-db-opens-postgres', async () => {
    const mod = await openDbPackage();
    expect(mod.pool).toBeUndefined();
    expect(mod.getPool).toBeUndefined();
    expect(mod.createPool).toBeUndefined();
    const { forbidden } = createRequire(import.meta.url)(join(HERE, 'build/rules/layers.cjs')) as {
      forbidden: { name: string; severity: string }[];
    };
    const rule = forbidden.find((item) => item.name === 'only-db-opens-postgres');
    expect(rule?.severity).toBe('error');
  });

  it.each(PLANTS)('refuses %s', async (_, file, line) => {
    const faults = await faultsIn(file, fileWith(line));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });

  it.each(HONEST)('allows %s', async (_, file, line) => {
    expect(await faultsIn(file, fileWith(line))).toEqual([]);
  });
});
