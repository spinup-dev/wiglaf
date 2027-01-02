// DAT-12: nothing starts out public. Every SQL file in contracts/ must give every privacy column
// NOT NULL and DEFAULT 'private_no_train'. A planted other default or nullable column fails.
//
// Function to build in packages/db/rules/index.ts: privacyFaults(files: Record<string, string>): string[]
// Reads every .sql file in the given map and returns one line per fault ("path:line ...").
import { describe, expect, it } from 'vitest';
import { filesIn, fileWith, LINE } from '../F05/built.ts';
import { openDbRules } from './built.ts';

const PG = 'contracts/postgres/0099_planted.sql';
const SQLITE = 'contracts/sqlite/planted.sql';

const contractSqlFiles = (): Record<string, string> =>
  Object.fromEntries(Object.entries(filesIn('contracts')).filter(([path]) => path.endsWith('.sql')));

const faultsIn = async (file: string, text: string): Promise<string[]> =>
  (await openDbRules()).privacyFaults({ [file]: text });

const PLANTS: [what: string, file: string, line: string][] = [
  [
    'a Postgres column defaulting to public',
    PG,
    "CREATE TABLE notes (id UUID PRIMARY KEY, privacy TEXT NOT NULL DEFAULT 'public');",
  ],
  [
    'a SQLite column defaulting to public',
    SQLITE,
    "CREATE TABLE notes (id TEXT PRIMARY KEY, privacy_tier TEXT NOT NULL DEFAULT 'public');",
  ],
  [
    'a privacy column without NOT NULL',
    PG,
    "CREATE TABLE notes (id UUID PRIMARY KEY, privacy_taint TEXT DEFAULT 'private_no_train');",
  ],
  ['a privacy column without any DEFAULT', PG, 'CREATE TABLE notes (id UUID PRIMARY KEY, privacy TEXT NOT NULL);'],
  [
    'a privacy column defaulting to NULL',
    SQLITE,
    'CREATE TABLE notes (id TEXT PRIMARY KEY, privacy TEXT DEFAULT NULL);',
  ],
  [
    'another privacy_* column starting open',
    PG,
    "CREATE TABLE notes (id UUID PRIMARY KEY, privacy_level TEXT NOT NULL DEFAULT 'workspace');",
  ],
  [
    'an ALTER TABLE adding an open privacy column',
    PG,
    "ALTER TABLE notes ADD COLUMN privacy TEXT NOT NULL DEFAULT 'public';",
  ],
  [
    'uppercase PRIVACY column starting open',
    PG,
    "CREATE TABLE notes (id UUID PRIMARY KEY, PRIVACY TEXT NOT NULL DEFAULT 'public');",
  ],
];

const HONEST: [what: string, file: string, line: string][] = [
  [
    'a Postgres column starting at private_no_train',
    PG,
    "CREATE TABLE notes (id UUID PRIMARY KEY, privacy TEXT NOT NULL DEFAULT 'private_no_train');",
  ],
  [
    'a SQLite column starting at private_no_train',
    SQLITE,
    "CREATE TABLE notes (id TEXT PRIMARY KEY, privacy_taint TEXT NOT NULL DEFAULT 'private_no_train');",
  ],
  [
    'an ALTER TABLE adding a private_no_train column',
    PG,
    "ALTER TABLE notes ADD COLUMN privacy_tier TEXT NOT NULL DEFAULT 'private_no_train';",
  ],
  [
    'a non-privacy column whose CHECK mentions privacy',
    PG,
    "CREATE TABLE agreements (document TEXT NOT NULL CHECK (document IN ('terms', 'privacy')));",
  ],
  ['a line comment mentioning an open privacy column', PG, "-- privacy TEXT DEFAULT 'public'"],
  [
    'a block comment mentioning an open privacy column',
    SQLITE,
    "/* CREATE TABLE t (privacy TEXT DEFAULT 'public'); */",
  ],
];

describe('DAT-12', () => {
  it('passes on every SQL file in contracts/', async () => {
    const { privacyFaults } = await openDbRules();
    const sqlFiles = contractSqlFiles();
    expect(Object.keys(sqlFiles).length).toBeGreaterThanOrEqual(7);
    expect(Object.keys(sqlFiles)).toContain('contracts/postgres/0001_init.sql');
    expect(Object.keys(sqlFiles)).toContain('contracts/sqlite/agent.sql');
    expect(privacyFaults(sqlFiles)).toEqual([]);
  });

  it.each(PLANTS)('fails on %s', async (_, file, line) => {
    const faults = await faultsIn(file, fileWith(line));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });

  it.each(HONEST)('allows %s', async (_, file, line) => {
    expect(await faultsIn(file, fileWith(line))).toEqual([]);
  });

  it('catches a planted fault hidden among real contract SQL files', async () => {
    const { privacyFaults } = await openDbRules();
    const sqlFiles = {
      ...contractSqlFiles(),
      [PG]: "CREATE TABLE leaked (\n  id UUID PRIMARY KEY,\n  privacy_tier TEXT NOT NULL DEFAULT 'public'\n);\n",
    };
    const faults = privacyFaults(sqlFiles);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${PG}:3\\b`));
    expect(faults[0]).toContain('privacy_tier');
  });
});
