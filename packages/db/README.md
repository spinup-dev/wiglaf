# db

The one door to Postgres. The SQL in `contracts/postgres/` is the truth, and this package applies it and opens it.

```ts
import { createDb, migrate, schema } from '@app/db';

await migrate({ connectionString: ownerUrl, appWebPassword });   // as app_owner. What is applied already is left alone
const db = createDb({ connectionString: appWebUrl, max: 10, statementTimeoutMs: 10_000 });   // as app_web

await db.withWorkspace(ws, user, (tx) => tx.select().from(schema.helpers));
await db.withWorkspace(ws, user, (tx) => tx.raw('SELECT * FROM reserve_budget($1, $2)', [jobId, usd]));
```

| Door | Role | For |
| --- | --- | --- |
| `withWorkspace(ws, user, fn)` | `app_rw` | All ordinary work |
| `withSignIn(fn)` | `app_auth` | Only `services/gateway/src/auth/` |
| `withCatalog(fn)` | `app_catalog` | Only `packages/scanner/` and `apps/desk/` |

Each door is one transaction. `fn` ends and it's saved, `fn` throws and nothing is. Good to know:

- Nothing that the work leaves on its connection meets the next customer: no temporary table, setting, lock, cursor or listener. After each transaction the connection is cleaned, in one round trip. It's closed instead when that fails, or when the work made something temporary or a named statement with a value written in it. A new one takes a few milliseconds.
- `tx` works only until `fn` ends. A query sent later is refused, because its connection may already serve another customer.
- A statement that fails spoils the whole transaction, also when you catch the error. The door then throws. To go on after a fault, put the risky part in `tx.transaction(...)`.
- Inner transactions that start side by side run one after the other, and a query beside an open one waits for it. So each can fail without taking another's rows along. Inside one, never wait for a query that began outside it: after 30 seconds that's a fault.
- Don't send `COMMIT` or `ROLLBACK` yourself. The door throws then, because nobody can say what was saved.
- An error has the statement, the code and the constraint, and never a value: a `…` stands in its place, and Postgres's `detail` and `where` are left out. Through Drizzle the error of Postgres is its `cause`.
- A door opened inside another one takes a second connection. When none comes free in `connectTimeoutMs`, 10 seconds if you leave it out, it throws. Open one after the other, or the program stands still that long under load.
- `withWorkspace` believes the workspace and the person it's given. Whether they belong together is asked before.
- Money and big numbers from a sum come back as strings. Moments do too, as Postgres writes them.
- `migrate()` keeps its list in `migrations.applied`, where no request can reach it. Each file is applied whole or not at all.
- `schema` has the columns and keys of each table, and the allowed words of each column that holds one word. Four lists of words have theirs only in the SQL, so their type is `string[]`: `helpers.model_order`, `user_settings.notify_via`, `user_settings.model_sources` and `deletion_jobs.parts_done`. Row rules, indexes and the other checks are only in the SQL too.

`@app/db/rules` has `dbFaults(files)` and `privacyFaults(files)`, for DAT-1 and DAT-12. Both take path and text, and give one line for each fault.

The tests start a Postgres of their own in Docker.
