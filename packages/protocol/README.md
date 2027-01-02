# protocol

The shared shapes: ids, errors, policies, commands, wire messages, the live connection and the doors between packages.

`src/` holds `contracts/protocol` copied in. It may only grow (COD-15), and `releases/<n>.json` keeps the JSON Schema of each release.

```ts
import { schemas, canonicalize, argsHash, jsonSchema, brokenShapes } from '@app/protocol';
```

- `schemas.server` refuses fields it doesn't know. `schemas.client` passes over them, so an old client keeps working.
- `schemas` has `ClientCommand`, `ServerEvent`, `ScreenPart`, `GatewayMessage`, `CompanionMessage`, `ToExtension`, `FromExtension`, and `commands` by id.
- A record in a schema is `record(value)` of `schemas-record.ts`, never `z.record`, which drops a key named `__proto__`. Zod converts it to JSON Schema by itself.
- `canonicalize` is RFC 8785. `argsHash(tool, toolVersion, args)` is sha256 of its utf8 text.
- `jsonSchema()` is today's shapes as plain JSON Schema data. `brokenShapes(last, now)` names every change that didn't only add.

No React, no database, no network. Every file in `src/` may only grow.
