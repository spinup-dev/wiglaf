# F03, a second look

What was tried on `packages/db`, the one door to Postgres. Each fault has a failing test beside this file, and the comment over it names the rule. Commands run from the repo root and need Docker. `F=tests/packets/F03/found` stands for the folder.

`kit.ts` makes two customers, Lantern (Anu) and Kaveri (Ben), with a row in every table that has a `workspace_id`.

## Faults: mend these first

- SHOWS ONE CUSTOMER ANOTHER'S ROWS. What a transaction makes for the whole connection stays there for the next customer (DAT-3): `pnpm exec vitest run $F/leftovers.test.ts`. A temporary table made in Lantern's transaction is read by Kaveri's. When it has the name of a real table, Kaveri's ordinary read of `helpers`, with Drizzle too, gives Lantern's helpers and not its own. A time zone and a session lock stay as well. It takes a statement such as `CREATE TEMP TABLE` or `SET` in `tx.raw()`, and nobody writes one yet. `DISCARD ALL` before the connection goes back ends all four, and named statements with it.
- LOSES DATA. Inner transactions side by side take each other's rows along (README: "`fn` ends and it's saved"): `pnpm exec vitest run $F/saved.test.ts`. Of three, one fails. The other two are told that they're saved, the door says so too, and no row is there. Drizzle calls every savepoint of one level `sp1`. One after the other works. It happens with `Promise.all` over `tx.transaction(...)`, which is what the README advises for risky parts.

## Faults: the rest

- The key of a session stands in the error when saving it fails (INV-13): `pnpm exec vitest run $F/secrets.test.ts`. Drizzle puts every value of a failed statement in the error's message, so a timeout at sign-in writes the key, and elsewhere a person's own text, into whatever logs the error. `tx.raw()` doesn't.
- Two ways around the three doors that fail no build (DAT-1): `pnpm exec vitest run $F/around.test.ts`. `import { drizzle } from 'drizzle-orm/node-postgres'` opens a pool of its own, and is the first example in Drizzle's guide. The layer rule doesn't see it either. And a pattern that ends in a slash, such as `/^uploads\//`, is read as the start of a comment, so a `withSignIn` after it is unseen. A `/\/*$/` hides the rest of the file. Seven files of this repo already have code hidden this way, among them `packages/i18n/rules/words.ts:19` and `tools/gen/shared.ts:33`.
- A new privacy column whose name doesn't begin with `privacy` (DAT-12): `pnpm exec vitest run $F/privacy.test.ts`. `upload_privacy TEXT NOT NULL DEFAULT 'public'` passes.

## What held

- Every table with a workspace, as the other customer with exact ids: read, change, delete, write into, move a row out, pull a row in, and overwrite by id: `pnpm exec vitest run $F/tables.test.ts -t "every table"`. Lantern's rows are the same, byte for byte, afterwards.
- No workspace and no person, and a person without a workspace: `pnpm exec vitest run $F/tables.test.ts -t "without a workspace"`.
- The functions that look past the row rule, with another customer's hold, job and person: `pnpm exec vitest run $F/tables.test.ts -t "functions that look past"`.
- What each role can reach: `pnpm exec vitest run $F/tables.test.ts -t "what each role"`. The sign-in door has 6 tables, the catalog door 3, the program itself none, and ordinary work no sign-in. None can read or change `migrations.applied`.
- 1,500 transactions, 40 at once over 3 connections, with a throw, a fault, a swallowed fault, a timeout, a killed connection and a branch that writes too late: `pnpm exec vitest run $F/holds.test.ts -t "one pool"`.
- A query sent after the end, and in the moment of the COMMIT: `pnpm exec vitest run $F/holds.test.ts -t "comes after the end"`. It's refused by the door, or runs as `app_web`, which has no rights.
- COMMIT, ROLLBACK, RESET ROLE and others through `tx.raw()`, taking `app_lookup` or `app_owner`, and a role and workspace set for the whole connection: `pnpm exec vitest run $F/holds.test.ts -t "leaves its own"`.
- A prepared statement used by the next customer and the next role: `pnpm exec vitest run $F/holds.test.ts -t "prepared"`.
- A workspace that's no UUID, empty, or doesn't exist: `pnpm exec vitest run $F/holds.test.ts -t "that is none"`.
- Eight migrators at once, one killed with SIGKILL halfway, and a file that fails in the middle: `pnpm exec vitest run $F/holds.test.ts -t "migrator"`.
- Two runs of the package's own test at once, and runs with a failed test, a broken or slow `beforeAll`, a timeout, an uncaught fault and `process.exit()`. Each has a container and a port of its own, and it's gone afterwards: `pnpm exec vitest run packages/db/src/doors.test.ts & pnpm exec vitest run packages/db/src/doors.test.ts & sleep 4; docker ps; wait; docker ps`.

## DAT-4 is right about what it leaves out

Nothing at run time reads the on-delete actions, unique constraints, indexes or checks of `schema`: the tables come from the SQL, and `drizzle.config.ts` is used by the test only. So a difference there can't change what the database does. The one danger is `drizzle-kit push`, which nobody may run. Compared by hand, 94 of 94 on-delete actions, 51 of 55 lists of allowed words and every plain start value agree with the SQL. The four lists that `schema` leaves out are arrays: `helpers.model_order`, `user_settings.notify_via`, `user_settings.model_sources` and `deletion_jobs.parts_done`. The README says that all are there.

## Known limits, without a failing test

- **A run that's stopped leaves its container.** With Ctrl+C, SIGTERM or SIGKILL, `afterAll` doesn't run, and the container goes on until someone removes it: `node_modules/vitest/vitest.mjs run packages/db/src/doors.test.ts & sleep 4; kill -INT $!; sleep 8; docker ps`. A run whose test hangs inside a door leaves one too, because `db.close()` then waits until its hook runs out, and the hook that removes the container isn't called: seen twice out of twice. The helper is `tests/packets/F03/pg.ts`. No rule names it, but the whole gate runs it now. A label, and a time after which the container ends by itself, would do.
- A door opened inside a door takes a second connection. When as many do that at once as the pool has, all wait for ever, since `createDb` sets no limit on waiting. Seen with `max: 1`. A `connectionTimeoutMillis` would turn it into a fault.
- `withWorkspace(ws, user)` trusts both. Anu with Kaveri's id sees Kaveri's workspace, people, shared connections, API keys and log, as the contract has it. Agents and files stay closed. So ACC-1 (K21) has to ask first, every time, and the README doesn't say so.
- `tx.raw()` can do what the three roles can. `SET ROLE app_auth` in it reads sign-ins, and no rule of DAT-1 looks for that.
- After `tx.raw('ROLLBACK')` the door still says that all is saved, since Postgres answers the later COMMIT with COMMIT. Two statements in one `tx.raw()` give `undefined`, not rows.
- `packages/testkit` has neither `pg` nor anything that opens Postgres, so today no product code gets there through it. But it may import `pg`, and `import { Pool } from '@app/testkit'` in a route passes both DAT-1 and the layer rule. Only SHP-7 would notice, later, and only from a `compose/` folder.
- `dbFaults()` doesn't see `createRequire(import.meta.url)('pg')`. The layer rule wasn't asked about that one.
- `privacyFaults()` passes over a column made inside `DO $$ ... $$`, by `RENAME COLUMN`, by `LIKE` or `CREATE TABLE ... AS`, or after an `E'...\'...'` text, and takes `NOT NULL` from a CHECK on another column. It refuses the careful way in steps (add, fill, then `SET NOT NULL`).
- A migration with its own `COMMIT` isn't whole or nothing: what stands before it stays, the list doesn't have it, and the message says that nothing was kept. `CREATE INDEX CONCURRENTLY` can't run at all. A file that's changed after it ran isn't noticed.
- `migrate()` listens to no fault of its connection. When Postgres goes away in the middle, the event ends the program before a `catch` around `migrate()` can say anything. Nothing of the file is kept, so starting again is enough.
- `app_owner` has to be a superuser. With CREATEROLE and BYPASSRLS only, `0001_init.sql` stops at `must be able to SET ROLE "app_lookup"`, and setting up `app_web` is refused. The compose file gives a superuser. Many hosted Postgres services don't.
- Promises side by side on one `tx` work, but `pg` warns that version 9 won't queue them.

## For the contract, not for this packet

- `deletion_parts(job)` doesn't ask whose job it is, though the note above the functions says "Each names the workspace itself". In Kaveri's transaction it lists Lantern's sites, computers and agents, given the job's id, and `open_deletions()` gives every id. `delete_workspace()` does ask. It's meant for one trusted job, so it's small: `await db.withWorkspace(KAVERI, BEN, (tx) => tx.raw('SELECT * FROM deletion_parts($1)', [jobOfLantern]))`.
- The functions that run as `app_lookup` say `SET search_path = public`. Postgres then looks in temporary tables first. A guest who can send SQL made a temporary `memberships`, gave `app_lookup` rights to it, and `app_is_guest()` said no. `public, pg_temp` closes it. It takes raw SQL, which can name any workspace anyway.
