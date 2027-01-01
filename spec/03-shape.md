# 3. How it fits together

```mermaid
flowchart TB
  subgraph You["What people use"]
    WEB["Web app"]
    PHONE["Phone app"]
    DESK["Desktop app"]
    CHAT["Telegram, Slack, email"]
    EXT["Chrome extension"]
  end
  subgraph Door["One door"]
    GW["Gateway: sign-in, API, webhooks"]
    SITES["Sites: apps people made"]
  end
  subgraph Workers["Small workers that sleep for free"]
    AGENT["Agent of a person or a channel: chat, tasks, memory"]
    ROOM["Room: what a shared channel shows"]
    BASE["Base: a customer list"]
    HAND["Hand: one computer or browser"]
    DOC["Doc: a file people write together"]
  end
  subgraph Shared["Shared by everyone"]
    PG[("Postgres: who may do what")]
    R2[("R2: files")]
    BF["Bifrost: models"]
  end
  subgraph Machines["Where work runs"]
    Q["Quick tools"]
    Z["Zeish computers"]
    B["Browsers"]
    C["Companion: your own computer"]
  end
  You --> GW
  WEB <--> AGENT
  PHONE <--> AGENT
  WEB <--> ROOM
  WEB <--> DOC
  ROOM <--> AGENT
  GW --> PG
  GW --> AGENT
  SITES --> R2
  AGENT --> PG
  AGENT --> BF
  AGENT --> HAND
  AGENT --> BASE
  HAND --> Q
  HAND --> Z
  HAND --> B
  HAND --> C
  AGENT --> R2
```

## 3.1 Four layers, and the build enforces them

```mermaid
flowchart TB
  P["Products: assistant, sales"] --> B["Blocks: chat, tasks, docs, records"]
  B --> S["Services: approvals, memory, search, budget, audit"]
  S --> F["Foundation: protocol, database, tokens, drivers"]
```

A file may import from its own layer's public entry points below it, never above and never sideways between blocks. `build/rules/layers.cjs` says so to the computer.

## 3.2 The repo

```
apps/        web  mobile  desktop  extension  sites  landing  legal  docs  desk
services/    gateway/src/{compose,auth,routes,middleware,channels/*,companion,hand-view,scim,public-api,agents-api,agui}
             actors/src/{compose,agent,room,base,doc,appdb,quota,hand,live}   quick   evals
packages/    protocol db testkit tokens brand ui-web ui-mobile block-kit i18n telemetry client socket access registry
             prompt policy redact budget audit vault net-guard files memory tools model-router model-catalog
             watches notify search runs swarm skills plugins scanner workflow
             parts screen-maker
             sandbox sandbox-zeish sandbox-quick sandbox-companion  browser browser-fetch browser-cloud browser-vm
             connectors/{google,slack,github}  exporters app-sdk voice speech hand-view
             sso retention siem billing portability mobile-native       billing/plans.json  <- given: prices and limits
  blocks/<id>/   manifest.ts  domain/  application/  adapters/  web/  mobile/
crates/      core  folders  companion  companion-setup  local-models  screen  screend  imessage
products/    assistant.ts  sales.ts
contracts/   postgres  sqlite  protocol  suites.md          <- given, frozen
design/      tokens  icons  screens  brand              <- given, frozen
tests/       packets/<id>/  fixtures  e2e  visual  security  load  a11y  cost  evals  live
deploy/      single  cluster  backup  machine
build/       packets.json  tests.json  stack.json  ledger.json  PROGRESS.md     <- the swarm's memory. Notes are on their own branch
```

Every package is called `@app/<folder>`.

**Nobody edits a shared list.** Actors, blocks, routes, channels and products are found by folder. Words, copied code and settings too: each package keeps its own `words/en.json` and `words/hi.json`, `UPSTREAM.md` and `settings.json`, and `pnpm gen` puts them together in `packages/i18n`, `UPSTREAM.md` and `deploy/.env.example`. `pnpm gen` also writes the registries. The gate runs it first in its own copy, and the merge bot commits what it makes. This is what lets many agents work side by side.

- **SHP-1** No import points up a layer, or from one block to another. **Check (rule, F01):** dependency-cruiser passes, and five planted bad imports each fail.
- **SHP-2** Registries come from folders. **Check (rule, F14):** a sample block, actor, route and product folder each show up in the registry with no other edit, and `pnpm gen --check` on `main` finds an old one.
- **SHP-3** The server never loads React. **Check (rule, F01):** no path from `services/` or `packages/protocol` reaches `react`.
- **SHP-4** A product is a list of blocks, and its web address picks it. **Check (e2e, Q04):** the sales product starts on its own address, opens on Customers, and its diff against the assistant is one file.
- **SHP-5** A call to another block goes through the policy gate. **Check (contract, F09):** a block calling another's `consequential` command gets `NEEDS_YES` with the `approvalId`, not a result.

## 3.3 How the pieces meet

`contracts/protocol/services.ts` has the door of each package: one `create...()` function with its full type. F02 writes the first `index.ts` of each, which answers "not built" with the packet's id. The owner replaces the body and may only add to the type. Until then everyone uses the fake from `packages/testkit`.

The real pieces are joined in one place for each program, its `compose/` folder. Each of the packets I01 to I05 writes one file there, `g1` to `g5`, with what its gate built. So no package knows who made the others. Afterwards each runs the tests of its gate again on the real pieces.

- **SHP-6** Every door has its type before anyone builds behind it. **Check (rule, F02):** each package in 3.2 that is named in `services.ts` type-checks, can be made, and answers "not built".
- **SHP-7** With `FAKES=off`, nothing from `packages/testkit` can be reached from a `compose/` folder. **Check (rule, I01):** follow the imports of the gateway, the actors and the web app. Then all three start on real pieces and answer a message, with a fake only at the model's own address.
- **SHP-8** The second gate's pieces are joined. **Check (contract, I02):** every command of its blocks answers in the running programs, and a live screen's two empty places hold the real card and the real crew.
- **SHP-9** The third gate's pieces are joined. **Check (contract, I03):** an agent in the running programs starts a computer and a browser, opens a shared file and puts an app online, each against its fake maker.
- **SHP-10** The fourth gate's pieces are joined. **Check (contract, I04):** a channel, a customer list, the companion's line and the phone app all speak to the running programs.
- **SHP-11** Nothing is left unjoined. **Check (contract, I05):** each `create...()` in `services.ts` is called from a `compose/` folder, each command in `commands.ts` and `wire.ts` has exactly one answerer, and "not built" comes from nowhere.

## 3.4 Ten promises that hold everywhere

The first list is proven piece by piece. The second tries the same promises on the finished product.

- **INV-1** Nothing of value lives only in a rented computer. **Check (crash, S01):** destroy a fake computer in the middle of 20 jobs. Every file saved before that is in the file store, and the next lease gets a new machine.
- **INV-2** The thinking loop runs in the agent, never in the computer. **Check (crash, K01):** with the computer stopped, the agent answers and an approval still works.
- **INV-3** An intent is saved before the act, and the result after. **Check (crash, K34):** kill the process at 12 chosen points in a send. The mail provider's fake sees 0 or 1 sends, never 2.
- **INV-4** An interrupted act is never repeated by itself. **Check (crash, K34):** killed between act and result, the turn becomes unclear and asks the person.
- **INV-5** A yes is tied to the exact act. The connection it goes through is part of the act. **Check (security, K09):** change one recipient, one amount, the account or one letter after the yes, and it's refused with `APPROVAL_ARGS_MISMATCH`.
- **INV-6** No model and no computer ever holds a key. **Check (security, K08):** plant a marked secret in every kind of connection and use each 40 times. No result, error, log line or event holds one.
- **INV-7** Looking for changes never wakes a computer. **Check (cost, K19):** a day of 200 empty checks makes 0 model calls and 0 computer starts.
- **INV-8** Private data never reaches a model that trains on it. One private source that hasn't said yes to it is always enough to block the free pool. **Check (security, K05):** 1,000 random mixes of sources, with and without that yes.
- **INV-9** Work starts on the cheapest thing that can do it. **Check (unit, S01):** 60 kinds of need, each with the level it must get. Only what needs a repo, a program or a disk that stays gets a Zeish computer.
- **INV-10** One customer can never see another's anything. **Check (security, K21):** with exact ids in hand, customer B is refused for each right and each kind of actor and item of customer A. SEC-2 tries the same on every real route and event.

**On the finished product:**

- **INV-11** A lost computer costs nothing but time. **Check (crash, Q03):** destroy the computer under a running task. Chat, task and files are there, and the task ends on a new one.
- **INV-12** Plain questions cost no machine. **Check (cost, Q03):** 20 questions start none, a sum uses quick tools, and only the repo starts a Zeish computer.
- **INV-13** No key gets out, anywhere. **Check (security, H01):** with marked secrets in every connection, run 40 tasks, then search every prompt, log, file, event, picture and disk. None is found.
- **INV-14** No private word reaches a model that trains. **Check (security, H01):** record every model call while the stories of gates 1 to 4 run with marked private data, and look at where each mark went.
