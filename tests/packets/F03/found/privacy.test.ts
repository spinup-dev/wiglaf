// DAT-12: "Each column for privacy has `private_no_train` as its start, and a planted other one fails." And SPEC.md 4:
// "Every column that says how private something is starts at `private_no_train`." These are ways a later migration would
// plausibly write one, and privacyFaults() says nothing.
import { describe, expect, it } from 'vitest';
import { openDbRules } from '../built.ts';

const FILE = 'contracts/postgres/0003_uploads.sql';
const faultsIn = async (sql: string): Promise<readonly string[]> =>
  (await openDbRules()).privacyFaults({ [FILE]: sql });

describe('a privacy column that starts open', () => {
  it.each([
    [
      'with what it is for before the word',
      "ALTER TABLE workspaces ADD COLUMN upload_privacy TEXT NOT NULL DEFAULT 'public';",
    ],
    ['in a new table, with no start at all', 'CREATE TABLE uploads (id UUID PRIMARY KEY, file_privacy TEXT);'],
  ])('is refused %s', async (_, sql) => {
    expect(await faultsIn(sql)).toEqual([expect.stringContaining('privacy')]);
  });
});

describe('a privacy column that starts closed', () => {
  it.each([
    [
      'with a type after its start',
      "ALTER TABLE bases ADD COLUMN privacy TEXT NOT NULL DEFAULT 'private_no_train'::text;",
    ],
    ['with the start before NOT NULL', "ALTER TABLE bases ADD privacy TEXT DEFAULT 'private_no_train' NOT NULL;"],
    [
      'in a count that only names private things',
      'ALTER TABLE workspaces ADD COLUMN monthly_private_files INTEGER DEFAULT 300;',
    ],
  ])('is allowed %s', async (_, sql) => {
    expect(await faultsIn(sql)).toEqual([]);
  });
});
