# TypeScript

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`. Shared in `tsconfig.base.json`, and no package loosens it.
- No `any`, no `as` except `as const` and at a schema's edge, no `!`. If you need one, the type is wrong.
- `type` for unions and shapes of data, `interface` for ports. Named exports only.
- Unions with a `kind` or `type` field, and a `switch` that ends in `assertNever(x)`.
- `readonly` on everything you don't change. Return new values.
- `async` all the way. Never leave a promise unhandled: `await` it, return it, or give it to `ctx.background()`.
- Cancel with `AbortSignal`, and pass it down.
- Money is a number of US dollars with 6 decimals in the code and `NUMERIC(12,6)` in Postgres. Time is milliseconds in UTC. Only the screen turns them into words.
- Names: files `kebab-case.ts`, types `PascalCase`, functions are verbs, booleans are questions (`isOpen`, `canSend`).
- A dependency comes from `build/stack.json`: add its line to the `package.json` your folder is in. Anything else: `node build/next.mjs ask <packet> "..."`, and carry on with a port and a fake.
- Prompts aren't code. They're files in `packages/prompt/prompts/<name>/<version>.md`, and a new version is a new file.
