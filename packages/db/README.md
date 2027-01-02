# db

The one door to Postgres.

- `createDb({ connectionString, max, statementTimeoutMs })` holds a private pool and opens only `withWorkspace(ws, user, fn)`, `withSignIn(fn)` and `withCatalog(fn)`. Each door takes one transaction-local role and returns its Drizzle transaction plus `tx.raw(sql, params)`.
- `migrate({ connectionString, appWebPassword, migrationsDir })` applies the SQL files of `contracts/postgres/` in order, records what it applied, and ensures the `app_web` login role.
- `schema` is the Drizzle schema matching those SQL files.
- `@app/db/rules` holds `dbFaults` and `privacyFaults` for the build checks.

```ts
import { createDb, migrate } from '@app/db';
import { dbFaults, privacyFaults } from '@app/db/rules';
```
