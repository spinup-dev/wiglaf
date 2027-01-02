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

- `tx` works only until `fn` ends. A query sent later is refused, because its connection may already serve another customer.
- A statement that fails spoils the whole transaction, also when you catch the error. The door then throws. To go on after a fault, put the risky part in `tx.transaction(...)`.
- Money and big numbers from a sum come back as strings. Moments do too, as Postgres writes them.
- `migrate()` keeps its list in `migrations.applied`, where no request can reach it. Each file is applied whole or not at all.
- `schema` has the columns, keys and allowed words of each table. Row rules, indexes and the other checks are only in the SQL.

`@app/db/rules` has `dbFaults(files)` and `privacyFaults(files)`, for DAT-1 and DAT-12. Both take path and text, and give one line for each fault.

The tests start a Postgres of their own in Docker.
