---
name: writing-code
description: How code is written in this repo. Load it before you write, change or review any TypeScript, Rust, SQL or React here. It gives the folder shape of a package, which way imports go, which design pattern fits which job, the size limits, and the checks that fail a change.
---

# Writing code here

Hundreds of agents write this code and none of them remembers the others. So the code has to explain itself, and a piece has to be replaceable without touching its neighbours.

## Before you write

1. Run `node build/next.mjs show <job>`. It has your packet, its rules, its pictures and what others said about it.
2. Look for what exists: `pnpm find <word>` searches every package's public exports, and `contracts/protocol` has every shape and door that packages share (`services.ts`, `commands.ts`, `client.ts`). Use it, extend it, and only then write your own.
3. Decide where it goes with the folder shape below. If you can't say in one sentence what a file is for, split it.

## The shape of every package, service and block

```
domain/        the rules. Plain types and pure functions. Ports (interfaces) for what it needs from outside
application/   one file for each thing it can do. Takes ports, returns a Result
adapters/      the outside world: database, network, a provider. Each implements one port
transport/     only in services: turns a request into one application call. Under 30 lines each
index.ts       the public door. Nothing else may be imported from outside
```

Imports go inward only: `transport` to `application` to `domain`. `adapters` know `domain` and nothing else knows `adapters`, except the one place that wires them together (`compose.ts` in a package, the `compose/` folder of a program, `main.rs`). A small package may be a single `domain/` and an `index.ts`. Don't make empty folders.

Full examples in TypeScript and Rust: `references/structure.md`.

## The twelve rules

1. **One job for each function, file and package.** If its name needs "and", split it.
2. **Depend on a port, not on a thing.** No `new ZeishClient()` inside a rule. It comes in through the constructor or an argument.
3. **Compose, don't inherit.** Small parts that hold other parts. Inheritance goes one level deep at most, and only for a real "is a".
4. **Classes hold something, functions work something out.** Use a class for what has state or a life (an adapter, a session, a connection). Use a plain function for everything else.
5. **Say it once.** The same rule, number, text or shape in two places is a fault. But two things that only look alike today stay apart: merge them the third time you see them.
6. **Make wrong states impossible.** Unions in place of a bag of optional fields. Typed ids. `unknown` at the edges, then a schema. No `any`.
7. **Expected failures are values.** Return `Result`. Throw only for a bug. Never swallow an error.
8. **No hidden inputs.** Time, ids, random numbers and settings come in as arguments or ports. So each test is exact.
9. **Small.** A function up to 40 lines, a file up to 300, 4 arguments, complexity 10. Over that, split it by meaning, not by line count.
10. **Names carry the meaning.** `expiresAt`, not `time2`. A comment says why, never what. No dead code, no commented-out code, no TODO without a packet id.
11. **Every payload has a schema.** Nothing is trusted because of where it came from, including our own other side.
12. **Every change can be repeated.** An idempotency key on everything that acts. A retry never does it twice.

## Choosing a pattern

Name the problem first. Use a pattern only when its problem is really there, and name the class after the job, not after the pattern (`ZeishSandbox`, not `SandboxAdapterImpl`).

| You have | Use | Here it is |
| --- | --- | --- |
| Something a person or a helper can do | **Command** | `BlockCommand`, one file each |
| Several ways to do one job | **Strategy** | Model choice, sandbox tiers, exporters |
| Someone else's API | **Adapter** | Channels, browsers, Zeish, MCP |
| Checks in a row, any of which may stop it | **Chain of Responsibility** | The policy gate, gateway middleware |
| Something that behaves differently by phase | **State** | Turns, tasks, takeover |
| The same extra around many calls | **Decorator** | Budget, log, retry, scopes around tools |
| Changes others need to hear about | **Observer** | `ui_events`, block events |
| Making one of a family by name | **Factory Method** | Drivers and adapters found by folder |
| A complicated set of steps behind one call | **Facade** | `index.ts` of every package |
| Going back to before | **Memento** | File versions, undo |

All 22 patterns of refactoring.guru, with where each belongs here and when to leave it alone: `references/patterns.md`.

## Before you hand it over

Run `pnpm gate <job>`. It runs types, lint, layers, size, copies, dead code, tests and your packet's own checks. Then read `references/review.md` as if someone else wrote the change.

Never make a check pass by weakening it: no `@ts-ignore`, no `biome-ignore` without a reason that a reviewer accepts, no skipped test, no raised limit, no edit under `tests/`. Unit tests inside your own package are yours, and wanted.

## More

- `references/structure.md` the folder shape, worked through in TypeScript and Rust
- `references/patterns.md` every design pattern and its place here
- `references/typescript.md`, `references/react.md`, `references/rust.md` language rules
- `references/testing.md` what to test at which level
- `references/review.md` the reviewer's list
