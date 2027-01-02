// DAT-1: all database work goes through one of three doors, and the build fails on a way around them. These are ways that
// dbFaults() doesn't see. The layer rule `only-db-opens-postgres` doesn't see them either: it looks for the folder of `pg`.
import { describe, expect, it } from 'vitest';
import { openDbRules } from '../built.ts';

const ROUTE = 'services/gateway/src/routes/uploads.ts';
const faultsIn = async (text: string): Promise<readonly string[]> => (await openDbRules()).dbFaults({ [ROUTE]: text });

describe('a pool of its own, opened by Drizzle', () => {
  it.each([
    ["Drizzle's first example", "import { drizzle } from 'drizzle-orm/node-postgres';"],
    ['the same with the other driver', "import { drizzle } from 'drizzle-orm/postgres-js';"],
    ['loaded late', "const { drizzle } = await import('drizzle-orm/node-postgres');"],
  ])('refuses %s', async (_, line) => {
    expect(await faultsIn(`${line}\n`)).toEqual([expect.stringMatching(`^${ROUTE}:1 `)]);
  });

  it('allows the words of Drizzle that open nothing', async () => {
    expect(
      await faultsIn("import { and, eq } from 'drizzle-orm';\nimport { pgTable } from 'drizzle-orm/pg-core';\n"),
    ).toEqual([]);
  });
});

describe('a pattern whose slash is taken for a comment', () => {
  it('sees what stands after it on the line', async () => {
    const line = 'export const mine = (path: string) => /^uploads\\//.test(path) && db.withSignIn(readAll);';
    expect(await faultsIn(`${line}\n`)).toEqual([expect.stringMatching(`^${ROUTE}:1 `)]);
  });

  it('sees the rest of the file', async () => {
    const text =
      "const clean = (path: string) => path.replace(/\\/*$/, '');\nexport const all = () => db.withSignIn(readAll);\n";
    expect(await faultsIn(text)).toEqual([expect.stringMatching(`^${ROUTE}:2 `)]);
  });
});
