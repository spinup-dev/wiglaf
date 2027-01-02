# protocol

The shared shapes: ids, errors, policies, commands, wire messages, the live connection and the doors between packages.

`src/` holds `contracts/protocol` copied in. It may only grow (COD-15), and `releases/<n>.json` keeps the JSON Schema of each release.

```ts
import { schemas, canonicalize, argsHash, jsonSchema, brokenShapes } from '@app/protocol';
```

- `schemas.server` refuses fields it doesn't know. `schemas.client` passes over them, so an old client keeps working.
- `schemas` has `ClientCommand`, `ServerEvent`, `ScreenPart`, `GatewayMessage`, `CompanionMessage`, `ToExtension`, `FromExtension`, and `commands` by id.
- A record in a schema is `record(value)` of `schemas-record.ts`, never `z.record`, which drops a key named `__proto__`. Zod converts it to JSON Schema by itself.
- A command that gives nothing answers `{ kind: 'done' }`: JSON drops an `output` that is undefined. Read it as `answer.output`, which is then undefined. Its output schema, `none()`, is `{ "not": {} }` in JSON Schema.
- `canonicalize` is RFC 8785. `argsHash(tool, toolVersion, args)` is sha256 of its utf8 text. It answers at once, also in a browser and on the phone: `src/sha256.ts` is written from FIPS 180-4, because WebCrypto is asynchronous and `node:crypto` is only in Node. Text with half of a surrogate pair has no canonical form, so both throw.
- `jsonSchema()` is today's shapes as plain JSON Schema data. `brokenShapes(last, now)` names every change that didn't only add.

No React, no database, no network, and nothing that only Node has: `src/browser.test.ts` bundles the front door for a browser and looks. Every file in `src/` may only grow.
