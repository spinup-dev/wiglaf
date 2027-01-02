import { describe, expect, it } from 'vitest';
import { dbFaults, privacyFaults } from './index.ts';

const ROUTE = 'services/gateway/src/routes/tasks.ts';
const SQL = 'contracts/postgres/0099_planted.sql';

describe('dbFaults', () => {
  it.each([
    ['a call with a type', 'await db.withSignIn<Row>((tx) => tx.raw(q));'],
    ['taken out of an object', 'const { withSignIn } = db;'],
    ['a name in brackets', "db['withCatalog'](work);"],
    ['a line after a quote in a regular expression', "const q = /'/; db.withSignIn(work);"],
    ['a driver loaded by itself', "import 'pg';"],
    ['a migrator of Drizzle', "import { migrate } from 'drizzle-orm/node-postgres/migrator';"],
    ['what stands after a pattern with a slash in brackets', "const p = /[/'*]/; db.withSignIn(work);"],
    ['what stands after a pattern that follows a bracket', 'if (on) /^a\\//.test(path) && db.withSignIn(work);'],
    ['what stands after an address in a page', '<p>See http://x.test {db.withSignIn(work)}</p>'],
    ['the code inside a template', `const t = \`//\${\`/*\`}\${db.withSignIn(work)}\`;`],
    ['a file inside a driver', "import Cursor from 'pg-cursor';"],
  ])('refuses %s', (_, line) => {
    expect(dbFaults({ [ROUTE]: `\n${line}\n` })).toEqual([expect.stringMatching(`^${ROUTE}:2 `)]);
  });

  it('finds an import over several lines, at its first', () => {
    expect(dbFaults({ [ROUTE]: "import {\n  pool,\n} from '@app/db';\n" })).toEqual([
      `${ROUTE}:1 takes the pool of @app/db. Use one of its doors`,
    ]);
  });

  it.each([
    ['a word of its own', "import { pool } from './threads.ts';\nimport { createDb } from '@app/db';"],
    ['a package whose name only begins alike', "import { page } from 'pgn-parser';"],
    ['a comment after a division', 'const half = a / 2; // withSignIn'],
    ['a comment inside a template', `const t = \`\${a /* withSignIn */}\`;`],
    ['the rules of Neon, which open nothing', "import { crudPolicy } from 'drizzle-orm/neon';"],
    ['a comment over lines', '/* withSignIn\n withCatalog */'],
  ])('allows %s', (_, text) => {
    expect(dbFaults({ [ROUTE]: text })).toEqual([]);
  });
});

describe('privacyFaults', () => {
  it.each([
    ["ALTER TABLE files ALTER COLUMN privacy SET DEFAULT 'public';"],
    ['ALTER TABLE files ALTER privacy DROP DEFAULT;'],
    ['ALTER TABLE ONLY public.files ALTER COLUMN privacy DROP NOT NULL;'],
    ['ALTER TABLE files ADD COLUMN size INT, ADD COLUMN IF NOT EXISTS "privacy" TEXT DEFAULT \'private_no_train\';'],
    ["ALTER TABLE files ALTER COLUMN share_privacy SET DEFAULT 'public';"],
    ["CREATE UNLOGGED TABLE t (a NUMERIC(12,6) CHECK (a IN (1, 2)), privacy TEXT NOT NULL DEFAULT 'free');"],
  ])('refuses %s', (line) => {
    expect(privacyFaults({ [SQL]: `\n${line}` })).toEqual([expect.stringMatching(`^${SQL}:2 \\w*privacy `)]);
  });

  it.each([
    ["ALTER TABLE files ALTER COLUMN privacy SET DEFAULT 'private_no_train';"],
    ["CREATE TABLE t (privacy TEXT NOT NULL DEFAULT ('private_no_train'));"],
    ['CREATE INDEX by_privacy ON t (privacy);'],
    ['ALTER TABLE files ALTER COLUMN privacy SET NOT NULL;'],
  ])('allows %s', (line) => {
    expect(privacyFaults({ [SQL]: line })).toEqual([]);
  });
});
