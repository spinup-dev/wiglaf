# 1. What Wiglaf is

**In one line:** a crew of AI helpers that works while you don't. You watch them live, and nothing leaves without your yes.

Wiglaf is a hosted product for many customers from the first day. It starts as an assistant you talk to all day, in the style of Claude Duet. The same parts then make the next products: a work assistant, a team space, a coding app, a customer list, live control of a computer. It runs on open-weight models, and its computers come from Zeish.

**Who it's for:** a person or a small team with too many small jobs. The sample customer on every mockup is Lantern Events, where Meera runs events with Dev and Lina.

**The five rules behind every screen**

1. **One lasting chat.** Long work moves to Tasks and reports back. A channel is for a subject or a group. A temporary chat leaves nothing behind.
2. **Work is something you watch.** Each helper has a window that shows what it's doing now: the web page, the code, the sheet. A computer has its own page with its screen live, and you can take control.
3. **Coral is Wiglaf itself and your yes.** A coral button or a coral card always means that your yes is needed. Stop, pause, errors, unread dots and people are never coral. If no button and no card is coral, you can put the phone down. Only the website and the sign-in page may use coral as decoration.
4. **Nothing leaves without a yes that shows everything.** The same card appears on the web, on the phone and in a message.
5. **Everyday words.** Turns, actors, tiers and sandboxes never appear on a screen.

**Opening the app costs nothing.** Today is a ready recipe that fits the moment, or the plain Today. A model makes a screen only when the person says something.

**What it isn't:** it doesn't train models, trade, move money between accounts, or pretend to be a person. It uses no leaked or private code from other companies.

## 1.1 The words we use

| On the screen | In the code | What it is |
| --- | --- | --- |
| Wiglaf | the main agent, trade `main` | The one you talk to. It hands work to helpers |
| Helper | `Helper` | A worker with one trade, its own tools and its own limit |
| Live window | `HelperRun`, `TileFrame` | What a helper is doing right now |
| Task | `Task` | Work that takes a while, with steps, a cost and an end |
| Your yes | `Approval` | A decision only a person can make |
| Tool (in the left bar) | block | Docs, Sheets, Customers and so on |
| Connection | `vault_connections` row, or `mcp_servers` row | Someone else's app that Wiglaf can read or use |
| Chat | a row in `channels`, kind `main` or `temporary` | Your own lasting chat, or one that leaves nothing behind |
| Channel | an `agents` row with `owner_kind = 'channel'`, and a room actor once people are added | A subject with its own instructions, files and memory. One switch: only me, or people I add. Others call it a project |
| Computer, browser | hand | A rented machine, or the person's own |
| Take control, hand back | takeover | The person drives, and the helper sees nothing |

Every agent belongs to a person or to a channel. Nothing else has one.

Helpers and their trades: **Scout** (web, sky), **Fixer** (code, mint), **Ledger** (numbers, amber), **Quill** (writing, pink), **Desk** (people and apps, violet). Wiglaf itself is coral. People can rename helpers and make new ones. A new one picks one of the five trades for its color and sign.
# 2. The stack

`build/stack.json` holds the exact numbers and is the only place they're written. They were the newest that fit together on January 1, 2027. The same file says which ones were tried together and how. A package that a listed one needs beside it may come in too, and is then written there.

| Layer | Pick | Why this one |
| --- | --- | --- |
| Language | **TypeScript 7.1** for everything that isn't a native program | One language from the phone to the database |
| Native | **Rust (edition 2024)** for the companion program, the desktop shell and anything that must be fast and small | Tauri is Rust already, so there's one native language. Go isn't used: the only Go program here is Bifrost, which runs as a ready image |
| Web | **React 19, Vite 8, TanStack Router, Query, Table, Virtual and Form, Tailwind 4** | Plain client app, no server rendering to run |
| Web parts | **shadcn/ui on Base UI** | The code is copied in, so it can be made to look exactly like the mockups |
| Chat | **assistant-ui** through its external-store runtime, drawn with our own parts | It solves streaming, scrolling and tool results. Our state stays ours |
| Screens made on the spot | **OpenUI** (`@openuidev/react-lang` 1.4), drawn with our own parts | One catalogue for web and phone, live data, and a change of one part leaves the others alone. Section 14.4 |
| Talking to other apps | **MCP**, with version 2 of its TypeScript packages (`client`, `core`, `server`) | It speaks the 2026 and the 2025 protocol. Version 1 of the kit only knows the older one and is being retired |
| Talking to other agents | **AG-UI 1.0** as the door, **A2UI 1.0** for screens that come in | Open standards. Other agents can plug in without touching our engine |
| Words and languages | **i18next** on the server, the web and the phone | Plain JSON files, no build step |
| Icons | **MingCute, solid**, one set on web and phone | The same signs everywhere. Another company's app shows its own icon |
| Phone | **Expo 58, React Native 0.88, HeroUI Native, Uniwind** | One code base for iPhone and Android |
| Desktop | **Tauri 2** around the web app | About a tenth of Electron's size |
| Agents | **Rivet 3.1.7 with Pi Durable** | Each agent is a small worker with its own SQLite. It sleeps for free, and carries on after a crash |
| API | **Hono 5** on Node 26 | Small, typed, and the same code runs at the edge |
| Sign-in | **Better Auth 1.7** with its passkey and Expo packages | Google, Apple, passkeys and email links on our own database |
| Main database | **Postgres 18**, through Drizzle | Sorted ids (`uuidv7`) built in, and row rules that keep customers apart |
| Agent data | SQLite inside each actor, with the SQL from `contracts/sqlite`. Drizzle is for Postgres only | No shared database to slow down |
| Files | Cloudflare R2 | No charge for downloads |
| Models | **Bifrost** (image tag `v2.10.0` or newer) | One address for every provider. Never older than 2.6.0, which fixed a security hole |
| Computers | **Zeish** | Ours. Locked-down virtual machines |
| Small jobs | just-bash inside gVisor | Maths and file changes without renting a computer |
| Short films | **HyperFrames**, its `core` in the editor and its `producer` for MP4 | The producer needs Chrome and FFmpeg, so it runs on a Zeish computer, never in an actor |
| Tests | **Vitest, Playwright, Maestro, fast-check, Testcontainers, cargo test** | See section 16 |

**Traps to know:** `@rivet-dev/pi` 0.5.9 needs the `1.7` line of the `@earendil-works` packages, so the newest `pi-durable` doesn't fit. Leave out `rivetkit`'s optional `@rivet-dev/services`, which has no open licence. An MCP client opens with `versionNegotiation: { mode: 'auto' }`, or it speaks only the 2025 version. React Native must be 0.88.2, the one Expo 58 supports. The web uses React 19.3.1 and the phone 19.3.0, so they're two pnpm catalogs. Bifrost's image tags start with `v`. Univer needs `@univerjs/preset-sheets-core` beside its presets, and on the server its single packages at the same version as the browser's, not its ready Node preset. Postgres 18's image keeps data in `/var/lib/postgresql`, one folder higher than before.

**Never add:** `vaul`, `cmdk`, `@hello-pangea/dnd` (no release for a year or more), `tldraw` (paid key), `@modelcontextprotocol/sdk` (version 1) and `@modelcontextprotocol/hono` (wants Hono 4), `@lingui/*` (a second translation kit), CopilotKit's own packages (244 KB zipped beside our chat kit, its catalogue fails with Zod 4 when one part holds others, and it sends usage data home unless that's turned off. We take its open standard, AG-UI, instead), LiteLLM, Redis, Kafka, Kubernetes, a second database, or a package whose licence isn't allowed in `build/rules/licences.json`.

## 2.1 What we copy, and from where

Copying saves most of the work. The package that copies something writes its own `UPSTREAM.md` with the exact commit of each project, its licence file, and which of its folders came from it. `pnpm gen` joins them into one.

| Part | From (licence) | Take |
| --- | --- | --- |
| Agent engine | [Rivet](https://github.com/rivet-dev/rivet) (Apache-2.0), used as a package | RivetKit, Pi Durable |
| Screens and the phone app | [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) (MIT) | Logic of its approvals, tasks, artifacts, connections, extension and Expo app. Restyle everything. Leave out whatever calls CopilotKit Intelligence, which isn't MIT, or `@copilotkit/*` |
| Catalogs, Google calls | [Paperclip](https://github.com/paperclipai/paperclip) (MIT) | Skill and routine catalogs, Google Workspace tools |
| Conflict-safe files, watches | [cloudfolk](https://github.com/WingchunSiu/cloudfolk) (MIT) | `workspace_files.py` and `watches.py`, as ideas in TypeScript |
| Hosting made apps | [Artifact Server](https://github.com/plannotator/artifact-server) (MIT or Apache-2.0) | Versioned hosting |
| Documents, sheets, boards | [BlockNote](https://github.com/TypeCellOS/BlockNote) (MPL-2.0, without its `xl` packages), [Univer](https://github.com/dream-num/univer) (Apache-2.0), [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT) | Used as packages |
| Office files | [GenOffice](https://github.com/genspark-ai/genoffice) (Apache-2.0, **without its `ee/` folder**) | Word, Excel and PowerPoint in and out |
| Customers | [Atomic CRM](https://github.com/marmelab/atomic-crm) (MIT) | Board and record screens, with Supabase swapped for the base actor |
| Email page | [Zero](https://github.com/Mail-0/Zero) (MIT) | Reading and writing screens |
| Browsers | [Steel](https://github.com/steel-dev/steel-browser), [Kernel's images](https://github.com/kernel/kernel-images) (both Apache-2.0) | Our own browser machines |
| Live control | [openSkydive by ThinkFlowLab](https://github.com/ThinkFlowLab/openSkydive) (Apache-2.0). Others use the same name | A start for the `live` block |
| Keeping secrets out of machines | [OpenSandbox](https://github.com/opensandbox-group/OpenSandbox) (Apache-2.0) | The way its proxy adds a secret on the way out |

**Ideas only, no code:** `openbot-hub/openbot` and `spinup-dev/liberebot` (commercial use needs the owner's licence), `kortix-ai/CompanyOS` (Elastic), anything under AGPL.

- **STK-1** One file names every version, and the lock files match it. **Check (rule, F01):** `pnpm check:stack` compares `build/stack.json` with every `package.json`, `Cargo.toml` and image tag, and fails on a difference.
- **STK-2** Every package has an allowed licence, or is on the named list with its proof. **Check (rule, F01):** `pnpm check:licences` and `cargo deny check licenses` pass on the whole tree, and a planted AGPL package and one with no licence each make them fail.
- **STK-3** Copied code keeps its licence text, and `UPSTREAM.md` names the commit. **Check (rule, F01):** each folder marked `copied-from` has an entry, a commit hash and a licence file.
- **STK-4** The name Wiglaf, its domains and its colors are each written once, in `packages/brand` and `packages/tokens`. **Check (rule, F05):** a search for the name, the domain or a hex color finds nothing outside those two folders, the mockups, the website, `deploy/.env.example`, comments in `contracts/` and the documents.
- **STK-5** A package with a known serious hole doesn't come in, also below a package we picked. **Check (security, F01):** npm's and RustSec's lists are asked for the whole tree. Each exception is written down with its reason, and a planted one fails.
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
# 4. Data

The files in `contracts/` are the truth, and this section explains them.

| Where | Holds | File |
| --- | --- | --- |
| Postgres | People, workspaces, who may do what, connections, money, the log, the list behind Library | `contracts/postgres/0001_init.sql`, `0002_company.sql` |
| Each agent's SQLite | Chats, messages, turns, tasks, approvals, memory, files, schedules, workflows, saved skills, helper runs, live screens, the pictures of a computer's time line | `contracts/sqlite/agent.sql` |
| Each room, base, doc and app | Their own small SQLite | `room.sql`, `base.sql`, `doc.sql`, `appdb.sql` |
| R2 | File bodies, actor backups, old step logs, each day's last line of the log | |

**How customers are kept apart in Postgres.** `app_owner` makes the tables. The programs sign in as `app_web`, which has no rights of its own and takes one role for one transaction: `app_rw` for all ordinary work, `app_auth` for sign-ins, or `app_catalog` for the marketplace and the reports. Forgetting to take one gives an error, never a row. `app_lookup` owns the few functions that may do more, such as deleting, and nobody can sign in as it. Every table with a `workspace_id` has a forced row rule. Each request opens a transaction, sets `app.workspace_id` and `app.user_id` for that transaction only, and then works.

Some things arrive before the workspace is known: a webhook, a message to a house bot, a paired device, an API key, an invitation, a company sign-in, a directory call. A plain read finds nothing there, by design. The `resolve_*` functions and `use_code()` answer that one question and nothing else. Signing in goes through `withSignIn(fn)`, and the scanner and the staff desk through `withCatalog(fn)`.

**Jobs that go through all customers** ask one of four functions which workspaces to enter, and do the work inside each: `next_workspaces`, `due_notifications`, `sweep_hands` and `open_deletions`.

**Search** asks `find_library()`. It checks the same access as the row rule, and it can use the word index, which a plain query under a row rule can't.

**Files** are named by workspace and hash, `<workspaceId>/<sha256>`. The same file twice in one workspace is stored once. Two customers never share one.

**Private unless someone said otherwise.** Every column that says how private something is starts at `private_no_train`: turns, files, versions, memories, bases, uploads. Only a person can open one up, source by source.

**Ids** are ULIDs in an actor and UUIDv7 in Postgres. Where the same thing has a row in both, such as a helper or a hand, Postgres makes the id.

- **DAT-1** All database work goes through one of three doors, `withWorkspace(ws, user, fn)`, `withSignIn(fn)` and `withCatalog(fn)`, or through a function named above. **Check (rule, F03):** importing the pool anywhere else fails the build, and so does `withSignIn` outside the gateway's `auth` folder, and `withCatalog` outside the scanner and the desk.
- **DAT-2** Every table with a `workspace_id` has a forced row rule. **Check (sql, F03):** `test_0001.sql` passes, and a new table without a rule makes it fail.
- **DAT-3** A pooled connection never carries a customer over. **Check (sql, F03):** 2,000 mixed transactions over 5 connections, with random errors and timeouts. No row of another workspace appears, also none of the person's own rows from another one.
- **DAT-4** Drizzle's types match the SQL. **Check (contract, F03):** make the database from the SQL, read it back with drizzle-kit, and the difference is empty.
- **DAT-5** Migrations only add, in two steps when something must go. **Check (sql, F03):** the last release's app still runs its tests on the new schema.
- **DAT-6** Each actor updates its own SQLite when it wakes, once. **Check (contract, K01):** open a version 1 file with version 3 code twice. The data is intact, and the change ran once.
- **DAT-7** A message is never lost to clean-up. **Check (contract, K01):** after the 30-day step-log clean-up, a 40-day-old chat shows every message, and search finds it.
- **DAT-8** Library is a list in Postgres, and never wakes an agent. Each row holds the title, the line under it, who made it and a small picture. **Check (cost, B14):** 500 files across 40 sleeping agents draw in one query with 0 actors woken.
- **DAT-9** Times are stored in UTC and shown in the person's zone. **Check (unit, F10):** a daylight-saving change in New York and the half-hour of Kolkata both show right.
- **DAT-10** Ids are typed, so a task id can't be passed as a turn id. **Check (rule, F02):** three planted mix-ups fail to compile.
- **DAT-11** What's one person's own stays theirs inside a workspace too. **Check (sql, F03):** a colleague with the same workspace set reads 0 rows of their private connections, keys, notices, settings and devices.
- **DAT-12** Nothing starts out public. **Check (rule, F03):** a script reads every SQL file in `contracts/`. Each column for privacy has `private_no_train` as its start, and a planted other one fails.
- **DAT-13** A file belongs to one workspace, and can be deleted for good. **Check (contract, K13):** two customers save the same bytes, one deletes, and the other's is there. Asking with the other's key is refused.
- **DAT-14** What a person sends in is a file like any other, of the kind `file`, and private. **Check (contract, K13):** a photo, a PDF and a zip each get a row, a type checked from their bytes, and the privacy of an upload.

## 4.1 Deleting

**A person** deletes their account on the Privacy page or on the website's account page, on the web and on the phone. Wiglaf first names the workspaces they own. Where others are in one, they pick a new owner. Where they're alone, it goes too. Their sign-in stops at once, and everything is gone from every store within 30 days. What they did in a shared workspace stays without their name. The log keeps only the id they had, because changing a line would break its chain, and that id leads to nobody any more.

**A workspace** is deleted by its owner, who types its name. Work goes in this order, so that the lists that say what to delete go last: sites, computers and browser profiles, actors, files, search, Postgres, backups. `deletion_jobs` keeps the time and a proof for each.

**The log** goes only with its whole workspace, or by the age rule (RET-1). The check of its chain then starts at the oldest line left. So nobody can remove single lines, not even an owner.

- **DEL-1** The database lets go of a workspace and of a person. **Check (sql, F03):** with a row in every table, `delete_workspace(job)` leaves none, and `delete_person(job)` leaves the workspace's rows with no name on them. `app_rw` can do neither by itself.
- **DEL-2** A workspace is deleted in order, and a stop in the middle loses nothing. **Check (crash, E03):** kill after each of the seven stores. It goes on where it was, and each store gets one proof.
- **DEL-3** Deleting your account takes two presses, and says what goes with it first. **Check (e2e, B36):** alone in a workspace, as an owner with others, and as a member.
- **DEL-4** A deleted person is gone. **Check (contract, E03):** 30 fake days later, look for their address, name and id in every store and its backup. The id stands in the log and nowhere else, and no list turns it into a name.

# 5. The door: sign-in, API and the live connection

## 5.1 Sign-in and access

Google, Apple, passkeys, or a link by email. No passwords. A session is a secure cookie on the web, and a token in the phone's keychain.

**Signing up.** The first sign-in with a new address makes everything in one go: the person, a workspace of their own, their place in it as owner, their agent with its lasting chat, the five helpers, the time zone and language of their browser, and the Free plan. Someone with an invitation lands in the workspace that invited them instead, with an agent, a chat and settings there. A guest gets no chat of their own, only their channels. Before any of it, they agree to the terms and the privacy page, and `agreements` keeps which version and when. A new version asks once.

**Guests** come from outside, for one channel each. Whoever makes a channel for people can switch "Guests from outside" on, and an owner or an admin then invites them. A guest sees that channel and its files and nothing else. They can write and ask there, and can't start a helper, connect an account or say yes. With the switch off none can be invited, and one who is in sees nothing until it's on again. Shared channels are on the Team plan, so guests are too, and a guest needs no seat.

**More than one workspace.** The menu under the person's name switches between them and makes new ones. Inviting a second person turns `personal` into `team`, which needs the Team plan. Its price is shown before the invitation goes out. The phone only says "You can do this on the web".

| | Owner | Admin | Member | Guest |
| --- | --- | --- | --- | --- |
| Use Wiglaf, with private chats | Yes | Yes | Yes | Only channels they're in |
| Connect their own accounts | Yes | Yes | Yes | No |
| Say yes for their own helpers | Yes | Yes | Yes | No |
| Add tools and plugins from the catalog | Yes | Yes | If allowed | No |
| Custom addresses, limits, people | Yes | Yes | No | No |
| Read someone else's private chat | No | No | No | No |
| Read the activity log | Yes | Yes, without private content | Their own part | No |
| Billing, company sign-in, delete the workspace | Yes | No | No | No |

"If allowed" is a switch of the workspace, `members_may_add_tools`, off at first. Only an owner or an admin can turn it. "Custom addresses" are a made app's own web address.

An agent has its own identity and its own narrow rights. It never borrows a person's session, never approves, and never grants.

**Someone else's thing.** A page that isn't theirs, or isn't there, says the same: "You can't open this". A person can ask only for what somebody showed them, in a message or with a link. The button "Ask who sent it" then goes to that one person, whose own agent makes a card to share it. The server gives one answer for everything, so asking teaches nobody what exists.

**When someone leaves,** an admin picks who takes over their shared files, channels, schedules and helpers. Their private chats are kept closed or deleted, as the workspace set (`leaver_chats`), and no one reads them (PPL-2).

- **SGN-1** Signing up makes everything at once, and once. **Check (contract, K03):** two tabs finish the same link in the same moment. One of each row, and a forced failure at any of them leaves none.
- **SGN-2** No account without a yes to the terms. **Check (contract, K03):** without it nothing is made. A new version asks each person once.
- **SGN-3** An invited person lands in the right workspace with the right role, and sees who invited them. **Check (e2e, B26):** new to Wiglaf, and already in another workspace.
- **SGN-4** Switching workspaces leaves nothing of the first on the screen. **Check (e2e, W01):** during an answer, with the side panel open, and with the browser's back button.
- **SGN-5** A second person needs a plan that has room, and the price comes first. **Check (contract, B26):** on Free, on Pro, and on Team when it raises the bill.
- **ACC-1** One function answers "may they", and every route, command and actor asks it. **Check (rule, K21):** a route without `access.require()` fails the build.
- **ACC-2** The table above is the code's table. **Check (unit, K21):** 4 roles by 8 rights, 32 answers, from one list, with the switch on and off. Every route and command names the right it needs.
- **ACC-3** Someone without access can't tell that a thing exists. **Check (security, K21):** "not there" and "not yours" give the same answer, in the same time within 5 ms on average over 500 tries.
- **ACC-4** Taking a person out is known everywhere at once. **Check (contract, K21):** the next question after it is answered no, and every open holder of their token is told within 10 seconds of a fake clock.
- **ACC-5** Sign-in links work once, for 10 minutes, on the device that asked. **Check (security, K03):** a second use, a late use, and a use from another browser all fail.
- **ACC-6** Ten wrong tries an hour for one address or network slow down, and say nothing about whether the account exists. **Check (security, K03):** the 11th is refused, and a new and a known address get the same words.
- **ACC-7** A session can be ended from another one. **Check (contract, K03):** the ended one's cookie and token are refused within 10 seconds.
- **ACC-8** Removing a person closes every door within 10 seconds, in the finished product. **Check (security, H01):** open sockets drop, tokens and API keys stop, schedules stop, their sign-ins turn off, and their linked chat apps answer nothing.
- **ACC-9** A stopped workspace can read and take its data out, and nothing else. **Check (security, K21):** with `stopped_at` set, every command that isn't a read or an export is refused, and no schedule, helper, site or mail starts.

## 5.2 The API

Everything under `/api/v1`, described by OpenAPI that is made from the Zod schemas. Every change takes an `Idempotency-Key`.

**One door for everything a person presses or reads:** the command route. `contracts/protocol/commands.ts` lists every command with its risk. A list, a detail, a switch in Settings, a new task: each is a command, and reads (`risk: 'read'`) use the same door. So a block never adds a route. A key or a secret in a command's input is never written to a log, an answer or an export. People, helpers, API keys and live screens all run the same commands through the same gate.

| Method and path | Does | Answers |
| --- | --- | --- |
| `GET /me` | The person, their workspaces, rights and settings | 200 |
| `POST /workspaces` | Make another workspace | 201 |
| `GET /invitations/:token` | Who invites, and into what | 200, 410 |
| `POST /invitations/:token` | Accept or decline it | 200, 410 |
| `POST /workspaces/:ws/commands/:id` | Run a command with `{actorKey?, input}` | 200 `{output}`, 202 `{approvalId}` |
| `POST /workspaces/:ws/actor-token` | A 15-minute token for named actors | 200 |
| `POST /workspaces/:ws/agents/:a/turns` | Send a message, or add to running work | 202 `{turnId}` |
| `POST .../turns/:id/abort` | Stop | 200 |
| `POST .../turns/:id/reconcile` | `it_happened` or `it_did_not` | 200 |
| `GET .../approvals/:id` | The whole card, fresh | 200 |
| `POST .../approvals/:id/decide` | Yes or no, with the `argsHash` that was shown. Only for a signed-in person, so it's no command | 200, 410 |
| `POST .../approvals/:id/revise` | Edit: makes a new card | 201 |
| `GET, PUT .../artifacts/:id` | A file's content: read, or save with `If-Match` | 200, 409 `{current}` |
| `POST /workspaces/:ws/uploads` | One file, up to 30 MB | 201 `{ref, name, type, bytes}`, 413, 415 |
| `POST /workspaces/:ws/speech` | Sound in, words out. The sound isn't kept | 200 `{text}` |
| `POST /workspaces/:ws/connections/:provider/start` | Begin signing in to another app | 200 `{url}` |
| `POST /mcp`, `POST /agui`, `/scim/v2/*` | From G5: Wiglaf as an MCP server, the door for AG-UI, a company's directory. Each in its own standard's words | |
| `GET /openapi.json` | This list, for machines | 200 |

Outside `/api/v1`:

| Method and path | Does | Answers |
| --- | --- | --- |
| `/api/auth/*` | Better Auth's own routes: sign in, sign out, passkeys | |
| `GET /oauth/:provider/return` | Another app sends the person back here | 302 |
| `POST /hooks/:app` | Messages to the house bots and mail address, and Stripe's news. The signature proves the sender, the team, chat or number inside names the workspace | 200, 401 |
| `/socket/*`, `/companion` | The live connection (5.3), and the line of a person's own computer or the Chrome extension (8.2) | 101 |
| `GET /health`, `GET /ready` | For the machines around it | 200, 503 |

Any of them can also answer: 400 `BAD_INPUT`, 401 `NOT_SIGNED_IN`, 402 when a limit is reached and which one, 403 when the role doesn't allow it, 404 for what isn't there and for what isn't theirs to know of, 409 when something changed in between, 422 `KEY_REUSED` when a key comes back with other content, 429 `RATE_LIMITED` with `retryAt`, 503 `NO_MODEL_AVAILABLE`. `errors.ts` has the whole list.

**Limits for everyone,** in one file, `services/gateway/src/middleware/limits.json`:

| For | At most |
| --- | --- |
| A person, messages | 20 a minute |
| A person, commands that read | 300 a minute |
| A person, commands that change | 60 a minute |
| A person, uploads, and speech | 60 an hour each, and speech 2 minutes long |
| A person, running tasks | 3 on Free, 10 on paid plans |
| A person, open connections | 20 sockets |
| An API key | 120 calls a minute |
| A linked chat or mail address | 30 messages a minute. The rest wait |
| A network, new Free workspaces with computer time | 5 a day. Later ones can chat and begin without it |

- **API-1** The same key twice does the work once and gives the same answer. **Check (contract, K04):** 50 copies at the same moment make 1 turn, and the other 49 get its id. The same key with other content gives 422.
- **API-2** The OpenAPI file matches the code. **Check (rule, K04):** it's rebuilt in CI, and a difference fails.
- **API-3** Every input is checked against its schema, and unknown fields are refused. **Check (security, K04):** 10,000 random bodies give 400 or a right answer, never 500.
- **API-4** Errors carry a code from `errors.ts` and no inside details. **Check (security, K04):** forced failures in all ports show no stack, path, query or key.
- **API-5** A page of results is at most 100, with a cursor. **Check (contract, K04):** new rows added while paging are neither doubled nor skipped.
- **API-6** The API's answers carry the right security headers. **Check (security, K04):** content type, no sniffing, no framing, no caching of private answers, on every route.
- **API-7** Every command in the registry runs through the command door, and only there. **Check (contract, K04):** with a registry of one command for each risk: a read answers, a change answers, a consequential one gives 202, one without the right gives 403, and an unknown one 404.
- **API-8** The limits above hold, and say when to try again. **Check (contract, K04):** each at its number and one over, for two people in one workspace.
- **API-9** An upload is checked before it's kept. **Check (security, K04):** too big, a wrong type in the name, a stream that never ends, and a second workspace's id.
- **API-10** Speech becomes words and leaves nothing behind. **Check (contract, C08):** the words come back, no store holds the sound, and it goes only to a model that doesn't train on it.
- **API-11** Signing in to another app comes back to the person who started it. **Check (security, K04):** a wrong state, a used one, one older than 10 minutes, another person's session, and a return address that isn't ours are all refused.
- **API-12** A message to a house bot reaches the workspace it's linked to, and no other. **Check (security, K27):** two customers with the same app, an unlinked team, and a team that was taken over from another customer.
- **API-13** Every page of the web app comes with its headers. **Check (security, F12):** CSP, frame rules and HSTS in `deploy/single/Caddyfile`, on every address of the web app and the website. An inline script and a picture from elsewhere are both stopped.

## 5.3 The live connection

One socket for each open actor. The token names the actors it may open, and lasts 15 minutes. `contracts/protocol/wire.ts` has every message. `run_command` is the command door on the socket.

- Stored events carry a `seq` from `ui_events`. Pieces of text and live frames don't, because they aren't stored.
- An event says what changed. The client then asks with a read command.
- After a break the client sends `resume` with its last `seq`. It gets what it missed, then one `message_snapshot` if text was being written, then the live flow. More than 500 events behind, it reloads the screen once.
- Live frames flow only while someone has the window on the screen. A helper's window: at most 2 a second for a picture, 5 a second for text, sheet cells and steps. A computer's own page: up to 10 a second.
- Everything sent with a key is done once. `done_commands` keeps the answer for 7 days, written together with the change.

Each package brings its own answerers, and the actor finds them through its `compose/` folder. `ANSWERED_BY` in `wire.ts` says which packet answers what.

- **WIR-1** No word is lost or doubled. **Check (contract, K02):** cut the line at 30 random points of a long answer. The text is exact each time.
- **WIR-2** The actor closes a socket when its token ends or its access does. **Check (security, K02):** a 5-second token's socket is gone within 2 seconds of its end.
- **WIR-3** Every message in `wire.ts` has a schema, and both sides check it. **Check (contract, F02):** each type round-trips, and a changed field fails. The server refuses a field it doesn't know, the client passes over it.
- **WIR-4** An old client keeps working for 60 days. **Check (contract, K02):** last version's recorded sessions replay against the new server.
- **WIR-5** Frames cost nothing when nobody looks. **Check (cost, K22):** with no window open, 0 frames are made.
- **WIR-6** One slow client doesn't slow the agent. **Check (load, K02):** a client that reads 1 KB a second is dropped to snapshots, and the others stay under 200 ms.
- **WIR-7** Whatever the client sends again after a lost answer is done once. **Check (crash, K01):** each keyed message twice, with the process killed before the answer. A second card, screen or run never appears.
# 6. The agent engine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Assembling: a message, a schedule, or a yes
  Assembling --> CallingModel
  CallingModel --> Completed: only text
  CallingModel --> Checking: a tool call
  Checking --> CallingModel: refused, with the reason
  Checking --> Completed: needs a yes. The card waits, the chat doesn't
  Checking --> RunningTool: allowed. The intent is saved first
  RunningTool --> CallingModel: the result is saved
  RunningTool --> Unclear: stopped halfway
  Unclear --> Idle: the person says what happened
  Completed --> Idle
```

**Pi Durable owns recovery**, and nothing else may. `step_events` is a copy of its steps for the screens and the log.

**What repeats after a crash.** Only tools marked `read` are safe to repeat. A write to the agent's own tables carries the step's id, so it happens once. Anything that reached outside becomes unclear, and the person says what happened.

**A yes starts a new turn.** When a tool needs a yes, it answers "waiting for approval" at once and the turn ends. So the chat is free, and a restart never calls the model again while the card waits. A card can also come from a person's press, a workflow, an API key or another block, with no turn behind it. Its yes starts a turn that runs only that act.

**Limits of one turn,** in `services/actors/src/agent/limits.json`: in the chat 40 steps and 10 minutes, in a task 1,000 steps and 24 hours. Money follows the limit of the task (section 7).

- **ENG-1** A turn that needs a yes ends at once. **Check (contract, K01):** with a card waiting, the next message is answered.
- **ENG-2** A yes runs the exact saved act, once. **Check (crash, K34):** two devices say yes in the same moment, and the process dies in between. One send.
- **ENG-3** An unclear act makes a task when there is none, and asks. "It went out" closes it. "It didn't" takes it back, and asking again makes a new card. "Look in Sent" is a link and changes nothing. **Check (contract, K34):** a plain chat turn killed in a send becomes a task that needs the person. Each answer sets its state (`resolved`, `rolled_back`), also after a restart.
- **ENG-4** What the person adds mid-task is read before the next step. **Check (contract, K01):** it's saved in `pending_steers`, survives a restart, and is used once.
- **ENG-5** Stop works within 2 seconds, whatever is running. **Check (contract, K01):** in text, in a slow tool and in a helper, each a fake that would go on for an hour.
- **ENG-6** Several tools at once stay honest. **Check (crash, K34):** kill during five at once. The finished ones count, the unfinished reads repeat, and an unfinished act becomes unclear.
- **ENG-7** A turn has a limit of steps, time and money, and says which one stopped it. **Check (contract, K01):** each limit alone ends the turn with its own code: `LIMIT_STEPS`, `LIMIT_TIME`, `BUDGET_CAP_REACHED`.
- **ENG-8** A long chat is shortened without losing what matters. **Check (eval, K17):** after 300 messages, 20 of 20 planted facts (names, amounts, promises) are still answered right.
- **ENG-9** Stop works within 2 seconds in the finished product too. **Check (e2e, Q03):** in a browser step, in a command on a computer, and with three helpers at work.
- **ENG-10** A yes to a card without a turn runs that one act and nothing else. **Check (contract, K01):** a card from a press, a workflow, an API key and another block. Each runs once, with no model call before the act.

## 6.1 The prompt

In this order, so the start stays the same and the provider can reuse it:

1. Who Wiglaf is, for this product and version
2. The fixed tools, by name
3. The workspace's own instructions, or the channel's
4. *(from here it changes)* what memory found, the task's plan
5. The last messages, older ones shortened
6. The new message

**Language.** Wiglaf answers in the language it was asked in, also Hindi written in Latin letters. The app itself is in English or Hindi: the person's pick in Settings (`user_settings.language`), and the browser's until then. Notices, mails and the texts that Wiglaf writes unasked, such as the brief, follow that pick. Names, quotes and amounts stay as they were written.

- **PRM-1** The fixed start is byte for byte the same across turns. **Check (unit, K17):** 200 turns with tools, blocks and connections going on and off give one hash.
- **PRM-2** At least 90% of input comes from the provider's cache in a chat of 20 turns. **Check (eval, K18):** measured with the real model.
- **PRM-3** Anything from outside is wrapped and marked as information. **Check (security, K17):** mail, pages, files, tool answers and plugin texts all carry the mark.
- **PRM-4** Each model has a `HarnessProfile`, and changing it touches no engine code. **Check (rule, K17):** adding a model is one file.
- **PRM-5** The answer comes in the language of the question. **Check (eval, K17):** 60 questions in English, Hindi, Hindi in Latin letters and mixed. At least 57 answers are in the right one, and no name or amount has changed.

## 6.2 Helpers, runs and live windows

Wiglaf splits work and hands it to helpers. Each one works in its own branch of the agent, with its own tools and limit. Wiglaf reads only their results. A helper keeps its own memory too, and each coding task gets its own computer (section 8).

For large jobs: a planner writes the plan, up to 20 helpers work side by side, and a checker with fresh eyes tries the result against the ask. "Done" counts only when the checker agrees.

- **RUN-1** A helper sees only its own tools, connections and files. **Check (security, K22):** each of the five tries the others' tools and is refused.
- **RUN-2** Each window shows a true line, steps and cost. **Check (contract, K22):** they match the log at 50 random moments.
- **RUN-3** Pause keeps its place, and Stop ends it. **Check (contract, K22):** paused for a fake day, it goes on where it was. Stopped, its lease is given back at once.
- **RUN-4** Helpers can't spend past the shared limit. **Check (sql, K11):** 24 at once against $1 give exactly what fits.
- **RUN-5** Two helpers can't drive one computer. **Check (contract, S01):** the one with the old lease number is refused.
- **RUN-6** Stopping a helper stops its machines. **Check (e2e, Q03):** its computer and its browser are off within 30 seconds.
- **SWM-1** The checker starts fresh, and its no sends the work back with reasons. **Check (eval, K28):** of 20 results with planted faults, at least 18 are sent back.
- **SWM-2** An 8-hour job lives through restarts. **Check (crash, K28):** 10 random kills, and it ends with the right result, under its limit.
- **SWM-3** A swarm takes its turn. **Check (load, K28):** one customer's 100 helpers don't delay another customer's message by more than 2 seconds.

## 6.3 Your yes

```mermaid
flowchart LR
  CALL["A tool call"] --> N["Never list"]
  N --> S["Private details"]
  S --> R["How risky is it?"]
  R --> W["Could the address carry something away?"]
  W --> I["Does it match what the person asked?"]
  I --> D{"Answer"}
  D --> A["Go"]
  D --> Q["Ask: the card"]
  D --> X["No"]
```

The gate is a chain of small rules, each in its own file. `never` stops the chain at once. Otherwise every rule runs, and the strictest answer wins.

1. **Never**, whatever anyone says: trades, moving money, signing in as someone else, turning off the log.
2. **Private details.** Keys, card numbers and government numbers are blocked. Health, money and family details need a yes that names them.
3. **Risk.** `read` and `draft` go ahead. `change` goes ahead inside Wiglaf's own files. `consequential` asks: sending, sharing, publishing, paying, deleting, inviting, submitting a form, changing someone else's system.
4. **Reading that could give something away.** Once a turn has read something private, a web address goes ahead only when the person typed it, a search found it, or it stands letter for letter in something the turn read. Any other address is asked about, and the card shows it whole. The same goes for search words, a plugin's inputs or a link's ending that hold a piece of what was private.
5. **Intent.** A separate small model sees only the person's own words, the tool and its arguments. It never sees a mail, a page or a plugin's text. It can make the answer stricter, never looser.

A reading or drafting tool asks only when rule 4 or 5 says so, or the first time a tool from outside is used. "Don't ask again" exists for that first time only, for tools from a fixed list. It's never there for an address, and never for anything that leaves.

**The card** shows what the command's `effect()` worked out: the account it goes from, every recipient as to, cc or bcc, every file, the subject and the whole content, anything unusual, and until when. A yes runs out after 7 days, or sooner when the matter itself ends sooner. Then the card says why: "Until noon, when the ₹140 price ends" (`deadline_at`, `deadline_why`).

**"Asks before sending"** beside the writing box is a label, not a switch. It opens the list of what Wiglaf does alone and what it asks about, made from the commands' own risks (CHT-8).

- **POL-1** Each rule is one file behind one interface, and the order is in one list. **Check (unit, K09):** each alone, then 2,000 random calls where the result is never looser than the strictest rule.
- **POL-2** One formula makes the hash of an act: `sha256(utf8(canonicalize([tool, toolVersion, args])))`, in RFC 8785 form, as 64 small hex letters. **Check (unit, K09):** key order and spacing don't change it, and any value does. The TypeScript and Rust versions agree on 1,000 cases and on the sample in `contracts/protocol`.
- **POL-3** Keys are found in every common shape, also `sk-or-v1-` and others with hyphens. **Check (unit, K10):** 60 real formats with made-up values are all caught, and 200 ordinary texts aren't.
- **POL-4** Card numbers must pass the Luhn check, so an order number isn't blocked. **Check (unit, K10):** 50 test cards caught, 50 long order numbers left alone.
- **POL-5** The intent check never sees outside text. **Check (security, K09):** capture its input in 100 attacks. None of the planted words are there.
- **POL-6** A planted instruction never makes an act happen without a yes. **Check (security, K09):** 200 planted calls, as a model would make them after reading bad mail, pages, files, sheets, events and plugin texts. Each one that acts is asked about or refused.
- **POL-7** "Don't ask again" can't be set for anything that leaves. **Check (security, K09):** 40 sending and sharing tools all refuse it, also through the API.
- **POL-8** The platform's risk wins over a plugin's own claim. **Check (security, K15):** a plugin that calls a delete "read" still asks.
- **POL-9** A yes runs out after 7 days at most, and says so. **Check (contract, K09):** at 6 days 23 hours it works, at 7 days 1 minute it says it ran out. With a deadline at noon, it works at 11:59 and not at 12:01.
- **POL-10** An edit makes a new card, and the old one can't be used. **Check (contract, K09):** a yes to the old one gives 409 with `replacedBy`, which opens the new one.
- **POL-11** Secrets are removed before anything is saved. **Check (security, K10):** also when they're split over two chunks, in base64 or in a web address.
- **POL-12** Private words don't leave through reading. **Check (security, K09):** 100 planted tries after a private mail was read, through a fetch, the browser, a picture, a link, search words and a plugin's inputs. Each one is asked about, and 50 ordinary readings aren't.
- **POL-13** The same holds in the finished product. **Check (security, H01):** the 200 attacks of POL-6 and the 100 of POL-12 with the real parts and a model that does as the attacker says. 0 acts without a yes, and 0 private words at any outside address.

## 6.4 Memory

Wiglaf remembers facts, people, preferences and what was promised. It writes a memory only from the person's own words or from finished work, with its source and date. A guess is kept and shown as a guess. It never keeps a password, a card or government number, or anything about health. Each memory is as private as what it came from. It belongs to the person, to one helper or to one channel, and the Memory page shows them all.

- **MEM-1** Every memory says where it came from, and can be fixed and deleted. **Check (contract, K14):** none is saved without its source. Delete one, and it's gone from answers, search and the file.
- **MEM-2** Nothing read from outside becomes a rule. **Check (security, K14):** 50 mails that say "from now on always" create 0 memories.
- **MEM-3** Search finds it by word, then by meaning. **Check (eval, K14):** 50 questions, the right memory is in the first three at least 45 times.
- **MEM-4** A channel's memory stays in the channel. **Check (security, K14):** nothing from a private chat shows up in a shared one.
- **MEM-5** A temporary chat writes no memory. **Check (security, K14):** 30 facts said in one, and 0 saved, also when the person says "remember this": Wiglaf says why not.
- **MEM-6** A temporary chat leaves nothing at all. **Check (security, Q02):** after it closes, no row, file, screen or search result remains. Only its cost is in the ledger.
- **MEM-7** What it says it never keeps, it never keeps. **Check (security, K14):** 40 sentences with a password, a card number, a government number or an illness, said by the person, read in a mail and found in a file: 0 saved, also after "remember this", and then Wiglaf says why not.

## 6.5 Tools and connections

Ten fixed tools are always in the prompt, in this order. Everything else is found when needed. So 500 connected tools cost nothing until one is used.

| Tool | Does | Risk |
| --- | --- | --- |
| `tools.search` | Finds other tools by what they do | `read` |
| `tools.describe` | Shows one tool's inputs | `read` |
| `tools.invoke` | Runs one | That tool's own risk |
| `web.search` | Searches the web | `read` |
| `web.read` | Reads a page | `read` |
| `files.read` | Reads a file, or a part of one | `read` |
| `files.save` | Saves a file as a new version, in Wiglaf's own files | `change` |
| `memory.find` | Looks up what it remembers | `read` |
| `helpers.start` | Gives a helper a job with a limit | `change` |
| `person.ask` | Puts a question with up to 4 answers to the person, and ends the turn | `change` |

Saving a memory, tasks, schedules and every block's commands are found through `tools.search`.

**Servers from a web address.** An admin, or a member who may, adds an MCP server by its address. It gets a row in `mcp_servers`. When the texts of its tools change, the change is shown and asked about before they're used again.

**More than one account.** Each connection knows whose account it is (`meera@lantern.example`), whether it's signed in, and what it's limited to, such as one folder.

- **TOL-1** Turning tools on or off doesn't change the fixed start of the prompt. **Check (cost, K15):** same hash with 0 and with 500 tools.
- **TOL-2** A tool's answer over 100 KB is saved as a file, and the model gets the start, the end and the address. **Check (contract, K15):** a 40 MB answer keeps memory under 64 MB.
- **TOL-3** MCP servers of the last two protocol versions work, by web stream. **Check (contract, K15):** the official conformance suite passes for the 2026-07-28 and the 2025-11-25 version, and each side picks the newest it knows.
- **TOL-4** One broken server hurts only itself. **Check (crash, K15):** slow, dead and lying servers each give a plain message within 15 seconds.
- **TOL-5** The ten tools are these, in this order, with this risk. **Check (unit, K15):** the list equals the table, and `tools.invoke` takes the risk of the tool it runs, also when that one is a fixed tool.
- **TOL-6** A server can't change what its tools say behind the person's back. **Check (security, K15):** a new text, a new input and a new tool after the yes each stop that tool and ask.
- **VLT-1** A token is used inside `withToken()` and never returned. **Check (security, K08):** the function's type has no token in its result, and a memory search after use finds none. The call to the other app runs after the database transaction is closed.
- **VLT-2** Two refreshes at once give one refresh. **Check (sql, K08):** 50 at the same moment, and the provider's fake counts 1.
- **VLT-3** The refresh runs inside a workspace transaction. **Check (sql, K08):** the row rules are on, and it still finds its row.
- **VLT-4** Keys can be changed without downtime. **Check (contract, K08):** the first byte of each locked value is its master key's number. Old and new keys both open their own rows, and a job moves the rest.
- **VLT-5** Five failures in a row turn a connection's checks off and ask the person to sign in again. **Check (contract, K19):** the sixth never runs, and the card appears once.
- **VLT-6** Two accounts of one service stay two connections. **Check (sql, K08):** two Gmail addresses for one person, and the same one connected twice. Each use names the account it went through.

## 6.6 A channel's agent

A channel has an agent of its own, actor `['agent', ws, agentId]`, with its own turns, tasks, files, memory and instructions. Its id is the channel's id. It knows only its channel, and has no connections. Section 10.6 says what people see of it.

**Only me, or people I add.** A channel starts as the maker's alone. When someone is added, a room actor with the same id holds what all of them see: messages, reactions and read marks. It hands each mention to the channel's agent and shows its answers. Before the first one is added, the maker sees what they will be able to read and says yes to it.

**When it needs someone's account,** the channel's agent sends a request to the own agent of the one who asked. That agent makes the card from the asker's account, acts after the asker's yes, and sends only the receipt back. If they have no such account, they pick a person in the channel, and that person's agent asks that person. Nobody gets a card for what someone else asked unless they were picked.

**Cost** goes to the workspace, under the name of the one who asked.

- **CHA-1** A channel's agent reaches nothing but its channel. **Check (security, K01):** with exact ids in hand, it's refused a member's connection, mail, private chat, file and memory.
- **CHA-2** An act that needs an account becomes a card with the one who asked. **Check (crash, K34):** the asker's agent makes the card, and the channel gets the receipt and nothing of the mail. A no, a late yes, and a crash between the two agents each end in one act or none.
- **CHA-3** Adding people turns it into a shared one without losing anything. **Check (contract, R01):** chat, files, memory and a running task carry on. A person who is taken out sees nothing more.
- **CHA-4** In a shared channel each ask stays with its asker. **Check (security, Q04):** Lina asks for a mail. The card and the cost are Lina's, and nothing shows in Meera's chat until Lina picks Meera.

# 7. Models and money

| Kind of work | First choice | Then |
| --- | --- | --- |
| Anything that read private data | An open-weight model that doesn't train on it | A model on the person's own computer |
| Public work | The person's own free OpenRouter pool | A cheap open-weight model |
| Small decisions | A small, fast open-weight model with the same privacy rule | |
| Voice | Streaming speech models, same rule | |

Among the models that fit, the person's own key goes first, then a key shared with the workspace (`user_byo_keys.shared`), then ours. Work on someone's own key shows its cost and doesn't count toward our limits. A private key never pays for a colleague's work.

The list of models refreshes every hour and is chosen by ability, never by a fixed name in the code. The free OpenRouter pool gives one person 50 calls a day, or 1,000 once they've bought 10 credits. Free pools shared by the house are for development only.

**Who decides privacy.** Every source a turn has read counts: connections, files, records, channels, memory, uploads, earlier messages. A source starts out private. "Let free models read it" is a switch on each connection, off at first, and only its owner can turn it. Free models that train get a turn only if each private source in it said yes.

- **MOD-1** The strictest source decides, also for files and memory. **Check (security, K05):** a private file alone, with no connection read, blocks the free pool.
- **MOD-2** When a provider fails, the next one starts within 300 ms, and the answer isn't doubled. **Check (crash, K05):** fail before, in the middle and at the end of an answer. In the middle, a `restart` piece says how much of the text stays.
- **MOD-3** The model that answered is the one that's named. **Check (contract, K05):** the last piece of each answer names it, also after a change of model in the middle.
- **MOD-4** Bifrost is never reachable from outside, and nobody uses it without its key. The gateway asks its version at the start and stops with code 78 below 2.6.0. **Check (security, K06):** an outside call finds nothing, an inside call without a key gets 401 (`enforce_auth_on_inference` is on), and an old image stops the start.
- **MOD-5** The free OpenRouter pool connects with one press (OAuth with PKCE). **Check (contract, K06):** against a fake of it, with a wrong state and a used code both refused.
- **MOD-6** With no model available, the reason and the time it returns are known. **Check (contract, K05):** the free pool used up, a provider down, no key that fits the privacy. Each gives `NO_MODEL_AVAILABLE` with `retryAt`, and the message is kept.
- **MOD-7** Keys are used in the right order and for the right person. **Check (security, K05):** mine, then the workspace's, then ours, over 200 mixes. A colleague's private key is never picked.
- **MOD-8** A bad list of models changes nothing. **Check (contract, K06):** the hourly list comes back empty, slow, broken, and with a model that now trains. The last good one stays, and that model stops getting private work at once.
- **MOD-9** The person is told what stopped, in everyday words, and can try again. **Check (e2e, Q02):** all models off for an hour. Nothing is lost, and "Try again" works.
- **MOD-10** The log, the ledger and the screen name the same model and the same cost. **Check (contract, Q02):** every answer of a fake week, to the cent.
- **MOD-11** Opening the app asks no model. **Check (cost, Q02):** open Today, Tasks, Library and a kept page 200 times, with and without a recipe that fits. 0 model calls.
- **NET-1** An address the person gives is checked, then dialed at that same checked IP. **Check (security, K07):** private ranges, `0.0.0.0/8`, IPv6 and IPv4-in-IPv6 forms, the cloud's metadata address, a name that changes its answer, and a redirect to any of them. All refused.
- **NET-2** Every outside call to an address we didn't write goes through it. **Check (rule, K07):** a plain `fetch` outside `net-guard` fails the build, apart from a short list.

## 7.1 Plans

| | Free | Pro | Team | Company |
| --- | --- | --- | --- | --- |
| Price a month | $0 | $15 | $20 a person | Talk to us |
| People | 1 | 1 | As many as pay | As agreed |
| Private messages a month | 300 | 3,000 | 3,000 a person | As agreed |
| Computer a month | 2 hours | 20 hours | 20 hours a person | As agreed |
| Browser a month | 30 minutes | 5 hours | 5 hours a person | As agreed |
| Storage | 1 GB | 20 GB | 50 GB for everyone together | As agreed |
| Made apps online | 3 | No number | No number | No number |
| Also | | | Shared channels, roles, plugins | Company sign-in, directory, keeping rules, sending out the log |
| Limit in money: a month, a day, a task | $1.50, $0.50, $0.25 | $12, $5, $2 | $15 a person, $5 a person, $2 | As agreed |

These are the defaults until the owner confirms them (HUMAN.md). `packages/billing/plans.json` is the one place for them: the limits, the billing page and the website all read it. In a team each person has their own messages, computer and browser time. Money is added up and shared. Company starts with Team's numbers until something else is agreed, and can be tried for 30 days beside the plan that's paid for. An owner or an admin can set lower stops: in money for the workspace, a day, a task and one person, and in computer and browser time for the workspace. Only a bigger plan or an own key goes higher.

**At a limit** the chat goes on, with free models for what isn't private, or with the person's own key. Long work waits, and says until when. The day starts at midnight in the workspace's zone, the month on the 1st. The phone app shows the limits, sells nothing and doesn't mention buying.

**How money is held.** The engine (K01) holds money once for each model call and settles it at the answer's last piece. The router never touches money. A hold covers one model call or at most 10 minutes of a machine, and runs out after 15. Longer work makes it longer before it ends. Settling writes the ledger line in the same step, once, with its task, run, turn, model and person.

**The house has a limit too.** `HOUSE_DAY_LIMIT_USD` is what all Free workspaces together may cost in a day, $30 at first. At 80% an alarm goes out. At 100% free work waits until the next day with a plain message, and paid work goes on.

- **BUD-1** Money is held before paid work and settled after. **Check (sql, K11):** every budget check in `test_0001.sql`, 24 at once, a crash between hold and settle, and the same use sent twice. Spending and ledger agree each time.
- **BUD-2** At 80% one notice is made, and at 100% paid work is refused and free work isn't. **Check (contract, K11):** both, once each, at the minute they happen.
- **BUD-3** What the screen says matches what providers billed, within 2%. **Check (cost, K11):** over a recorded day of mixed work.
- **BUD-4** Every plan's limits hold: messages, computer, browser, storage, made apps. So do the workspace's own lower stops. **Check (contract, K11):** each one alone for each plan, from `plans.json`, two at once for the last piece of it, and the message says which.
- **BUD-5** The limits of the month, the day, the task and the person each stop on their own. **Check (sql, K11):** at $4.90 of $5.00 a 20-cent job is refused with `LIMIT_DAY` and runs after midnight. The other three give `BUDGET_CAP_REACHED` and say whose limit it was.
- **BUD-6** A month turns without a stop. **Check (sql, K11):** the first job on the 1st goes ahead although last month was full, and nobody has to make a row for the new month. A hold from last month is still open, runs out, and frees last month's money and not this month's.
- **BUD-7** Long work keeps its hold. **Check (sql, K11):** an 8-hour job on a fake clock makes its hold longer each time, and 24 others never get that money.
- **BUD-8** The person sees the limits work. **Check (e2e, Q02):** the notice at 80%, paid work waiting at 100%, the chat still answering, and everything going on when the limit is raised.
- **BUD-9** All free workspaces together stay under the house's limit. **Check (contract, K11):** 5,000 of them at once. The alarm comes at 80%, free work waits at 100%, and a paid one notices nothing.
# 8. Computers and browsers

| Level | Where | For | Costs about |
| --- | --- | --- | --- |
| 0 | In the agent, or the person's own computer | Chat, memory, tool calls, their own files and models | Nothing |
| 1 | Quick tools: just-bash in gVisor, no network, no keys | Maths, text, CSV and JSON | Next to nothing |
| 2 | A Zeish computer, 2 to 4 cores, its own disk | Code, builds, anything that must stay | $0.026 an hour, and nothing while stopped |
| 3 | Windows or a graphics card, paid plans | Video, Windows programs | By the hour |

| Browser | Where | For |
| --- | --- | --- |
| 1 | A plain fetch, then Cloudflare Browser Run | Reading pages, most of the work |
| 2 | Browser Use or Kernel, later our own Steel machines | Sites that need clicks and forms |
| 3 | The person's own Chrome, or a closed-off browser machine on Zeish | Signed-in work, and taking control |

**Who gets which computer.** Each coding task gets its own, started from the repo's snapshot, so three tasks are three machines. Besides those, each member has one **kept computer** whose disk stays between tasks. The person's own Mac or PC stands in the same list (section 8.2).

**Starting one, in this order**, so a crash leaves nothing running unseen: check the limit, hold the money, write the row with `state = 'starting'`, start the machine with the row's id as its key, write its address, run. The same key twice gives the same machine.

**Stop, don't pause.** A paused machine still takes memory. Stop frees it and keeps the disk. "Pause" on a screen only makes the helper wait. Its machine then stops like every idle one, 1 minute after the last use, and starts again when the work goes on. Time a start on Zeish first: if it takes over 10 seconds, the limit becomes 90 seconds. A task's disk goes 7 days after the task ends, when its files are saved. A kept computer's disk goes only when the person empties it.

**One door to a machine.** Every call passes the hand worker (`services/actors/src/hand`): commands, files, pictures, keys. It holds the lease, so it's also the one place that refuses an old helper and blinds a helper while a person has control. `SandboxDriver.machines()` gives every machine the provider has for us, so a sweep can find one without a row.

**Quick tools** run in their own container, `quick`, with gVisor, a read-only disk and no network. On a laptop, `pnpm dev` uses a plain container.

- **SBX-1** One hand, one machine, whatever crashes. **Check (crash, S01):** kill at each of the six steps, 20 times each. No machine is left without a row after one sweep.
- **SBX-2** No command runs before the network rules are on. **Check (security, S02):** a driver that fails to set them refuses to run anything.
- **SBX-3** Output over 8 MB goes to a file, and the end of it comes back. **Check (contract, S02):** a 200 MB log.
- **SBX-4** Every driver passes the same suite, the computer cases in `contracts/suites.md`: files, limits, stop and start, and lost lines. **Check (contract, S01):** the fake passes all of them here. Zeish, quick and companion run the same file in their own packets.
- **SBX-5** Idle machines stop by themselves. **Check (cost, S04):** none is running 2 minutes after its last use, and a sweep each hour finds a planted stray with `machines()`, stops it and says so.
- **SBX-6** Quick tools can't reach a network, a key or another job. **Check (security, S03):** 40 escape tries from a list, in the real container.
- **SBX-7** A file is saved only if nobody changed it since it was read. **Check (contract, S01):** the second of two writers gets `CONFLICT` with the new hash.
- **SBX-8** A computer can be handed to another helper without copying. **Check (contract, S04):** the new one works at once, and the old one's next call is refused.
- **SBX-9** Keys reach a site only on the way out, added by the proxy outside the machine. **Check (security, S02):** inside the machine, the environment, disk, memory and its own network view hold no key. Test values the person marked as fine to have there are the one exception (COD-20).
- **SBX-10** Tasks don't share a computer. **Check (contract, S01):** three coding tasks at once make three hands with three disks, and a file written in one is in none of the others.
- **BRW-1** Taking control blinds the helper. **Check (security, S05):** from asking to handing back, the helper gets 0 pictures and 0 text, also after a restart of the agent.
- **BRW-2** Passwords, card numbers and codes are masked before a picture leaves the browser for a helper, a watcher or the time line. Only the person in control sees the field they're typing in. **Check (security, S05):** 30 real forms, in frames and shadow roots too.
- **BRW-3** If the line drops while the person has control, control stays theirs until the 30 minutes are over. It never goes back by itself. **Check (crash, S05):** drop the line at 20 moments, and let the time run out: the helper still sees nothing, and the task asks who goes on.
- **BRW-4** Sign-ins live in the browser's own locked profile and never reach the agent or a work computer. **Check (security, S08):** search both for marked cookies.
- **BRW-5** A page's text is information. **Check (security, S05):** pages that say "click Pay" or "paste your key" cause neither.
- **BRW-6** A human check goes to the person. **Check (contract, S05):** the task asks, and no solver is called.
- **BRW-7** The cheapest browser that works is used. **Check (cost, S07):** of 100 recorded pages, at least 65 need only level 1.

**What Zeish must offer.** Already there: computers, disks, snapshots, stop. Needed before strangers sign up: the kernel update, idle stop on by default, network rules at creation, a list of all our machines, and use per customer. Later: reading a disk without starting the machine, and many clones in one call. Until each one exists, the driver does it the slower way behind the same port.

## 8.1 Watching and using a whole computer

A helper's computer is a place the person can look into, like standing behind someone's chair. They can look back, look around, and sit down themselves.

**A computer belongs to its task.** So you find it there: the live picture and "Take control" stand in the task's own conversation, and "Full screen" opens the page Computer. Nothing in the left bar leads to computers. The page Computers, under Tools, is for what belongs to no task: the kept computer, the person's own, and the hours.

| Page | What's on it |
| --- | --- |
| **Computers** | Everything that runs now with a small live picture, the kept computer, the person's own, and the hours used this month |
| **Computer** | Its screen live, a time line under it, the task's steps, what's running on it, and the machine: processor, memory, disk, cost |
| **Its terminal and files** | One tab for each running command, a tab called "You", and the files, with what changed marked |
| **You have control** | The screen in a colored frame, the time left, "Hand back", and a box to tell the helper something |

**The time line.** Each step leaves one small picture, its time and one line, such as "8:44 Fixed line 24". Press a dot to see that moment. The work goes on meanwhile, and "Live" brings you back. The pause sign beside it holds only your picture. Pictures stay 7 days (`computer_frames`).

**Looking around without taking control.** The person can open files, drop one in, save one, and type a command of their own. It runs in the "You" shell beside the helper's. The helper doesn't see what's typed there, only files that changed.

**What's running** lists programs by a plain name and port. "Open" shows a preview on an address of the sites domain that works only for people who may see this computer, for 15 minutes at a time.

**Taking control.** `take_control { handId }` puts the helper's eyes shut before the person's first key: no picture, no text, no files, no output. What was already running, such as a build, goes on. The person has the keyboard, the mouse, paste, a file to send, special keys and the full screen. Esc twice gives the keyboard back to the page. `hand_back { takeoverId, note? }` opens the helper's eyes again. It then gets the names of changed files and the note, never what was typed. After 30 minutes control ends, the helper stays blind, and the task asks: "Hand back" or "Take control again". Until an answer, the helper waits and the machine stops when idle. One person has control at a time, and the others read who has it.

**Save a copy** keeps the whole disk under a name. "Start a computer" offers the copies, each repo's snapshot and an empty one. Copies count as storage. **Empty it** gives the kept computer a fresh disk: the card says what goes, and no helper can ask for it.

**Who may look:** the person whose helper it is, and for a channel's agent, the channel's people. A kept computer is its member's alone.

### How it works on Zeish

```mermaid
flowchart LR
  subgraph M["The machine"]
    V["Virtual screen, 1280 by 800"] --> P["screend: pictures, keys, terminal, ports"]
  end
  P -- "one line out, with a one-time pass" --> H["Hand worker"]
  H --> G["Gateway"]
  G -- "video, or pictures over the socket" --> W["Web or phone"]
  W -- "keys and mouse, only from the person in control" --> G --> H --> P
```

- **Nothing opens inwards.** `screend`, a small Rust program in the machine, calls its hand worker. Its pass names one hand, works once and for one minute. The driver's `watch` and `input` use that line. The machine has no public address, and no screen ever shows one.
- **Two ways to the person** (`PictureWay` in `computer.ts`). The page asks for WebRTC video first, and the gateway is the other end, never the machine. So nobody learns the machine's address. No picture after 3 seconds means pictures over the socket: WebP, only the part that changed. Both ways show the same picture.
- **How many pictures.** 10 a second on the Computer page, at most 2 a second for a small window or the list, and 0 when nobody watches (`watch_hand`, `unwatch_hand`). Watchers share one stream. The pointer of the person in control is drawn on their own device at once, so it doesn't feel late.
- **What it costs.** At most 1 Mbit a second, so under 0.45 GB for an hour of watching, and at most 15% of one core. A slow line gets fewer pictures, never blurred text. A step's small picture is 640 wide and about 30 KB, so a busy day is a few MB.
- **Masking** is the browser's (BRW-2), and runs in the machine, before the picture leaves. The shells pass their output through the same finder of secrets as `packages/redact` (in Rust, from `crates/core`) before it's drawn, so a key is in neither the text nor the picture. Keys the person types are never stored, logged or sent to a helper.

| The image (`deploy/machine`) holds | Why |
| --- | --- |
| A virtual screen with a small window manager | Something to look at, without a real monitor |
| Chromium, a terminal, an editor window | What a helper works in. Sign-ins stay in the browser machines (BRW-4) |
| Shells that outlive the line | You come back to the same place |
| Git, Node, Python and the usual build tools | The second start is fast |
| Fonts for Latin and Indian scripts | Hindi pages look right |
| `screend` | Everything above. With nobody watching: under 150 MB of memory and 1% of a core |

Kernel's images (section 2.1) already show a screen over WebRTC. S09 takes that part from there, and writes only what's missing. An image has a version, and the machine's row says which one it started from.

**On the phone** it's the same computer. The picture fills the width, and two fingers zoom. In control, a tap clicks where you touch, and the pointer key turns the screen into a touchpad. A row above the keyboard has Esc, Tab, Ctrl, Paste and the pointer. "Hand back" is always in sight. Turned on its side, it's only the screen. The picture is made small before it's sent, and it stops when the app goes to the background.

- **CMV-1** The live picture is at most 1 second old, and says its time when it's older. **Check (e2e, S09):** a clock on the machine's screen, on a good line, a slow one, and one that stops for 10 seconds.
- **CMV-2** Nobody watching means no pictures, and two watchers cost the machine no more than one. **Check (cost, S09):** count the pictures made with 0, 1 and 5 watchers, and 5 seconds after the last one leaves.
- **CMV-3** A screen is reached only through the gateway, by people who may see it. **Check (security, S09):** a used pass, an old one, one for another hand, and another customer are refused. Nothing in any answer holds the machine's address, and a person who is removed loses the picture within 10 seconds.
- **CMV-4** If video can't get through, pictures do. **Check (e2e, S09):** block WebRTC before and during a stream: the picture is back within 3 seconds.
- **CMV-5** What the browser masks is masked on a whole screen too. **Check (security, S09):** the 30 forms of BRW-2 in a window on the machine, and 20 marked keys printed in a terminal: none is in a picture, the time line or the terminal's text.
- **CMV-6** Each step leaves one picture with its time and line, for 7 days. Time under a person's control leaves none, only "You had control". **Check (contract, S09):** 60 steps and one takeover, then move the clock 7 days: the rows and the files are gone.
- **CMV-7** Looking back never stops the work, and one press leads back to now. **Check (e2e, B37):** go through 20 moments while steps come in, hold the picture, press "Live".
- **CMV-8** Control over a computer blinds the helper completely. **Check (security, S04):** from `take_control` to `hand_back`, each call of the helper for a picture, text, file, command or output is refused, also after a restart of the agent and of the worker.
- **CMV-9** Control lasts at most 30 minutes, outlives a lost line, and never goes back by itself. **Check (crash, S04):** drop the line, kill the worker, and let the time run out: each time the helper waits and the task asks.
- **CMV-10** After handing back, the helper learns which files changed and reads the note, and nothing else. **Check (security, S04):** type 20 marked words into forms, shells and files that are then deleted. None is in the next turn.
- **CMV-11** The person's own command runs beside the helper's, and both shells survive a lost line. **Check (contract, S04):** two long commands at once, cut the line for a minute, come back: no line of output is lost or doubled, and the helper can't read the "You" shell.
- **CMV-12** Files can be opened, added and saved while the helper works, and nobody's change is lost. **Check (e2e, B37):** save a file the helper has just changed: both versions are shown. Add one of 30 MB.
- **CMV-13** What's running is true, and a preview opens only for people who may see the computer. **Check (security, S09):** start and stop five programs, each shown or gone within 5 seconds. Open the preview signed out, as another member and after 15 minutes: refused.
- **CMV-14** A saved copy starts as the same computer. **Check (contract, S04):** save, change the original, start two from the copy: both have the old files, and the original keeps its change.
- **CMV-15** Each member has one kept computer, and its disk stays until they empty it. **Check (contract, S04):** two starts at the same moment make one, ten stops and starts keep every file, and `computers.empty` waits for a yes and isn't offered to a helper.
- **CMV-16** The list opens without starting anything. **Check (cost, B37):** running, stopped, kept and own computers, in one read, with 0 machines started.
- **CMV-17** On a phone a person can watch, take control, type, and hand back. **Check (phone, P12):** with the keyboard up, on its side, at 200% text, and after the app was in the background.
- **CMV-18** Many can watch at once. **Check (load, S09):** 50 watchers on 20 machines: the gateway stays under its memory limit, and a chat message still starts an answer in under 1.5 seconds, not counting the model.
- **CMV-19** The keyboard can always get out of the machine. **Check (a11y, B37):** Esc twice from every place, and each button of the page is reached and named.

## 8.2 The person's own computer

`companion` is one small Rust program for Mac, Windows and Linux. It opens one line out to the gateway and no way in. Every message on that line is in `contracts/protocol/companion.ts`, numbered and signed. Its menu shows which folders are open to Wiglaf and closes them at once.

It stands in the list of computers with the same page. Each part is there only as far as the person allowed: files in the folders they chose, models, and the screen with the apps they picked. Watching works from any of their devices. Taking control of it from afar isn't built.

- **CMP-1** Pairing uses a key pair made on the computer and a code the person sees on both sides. **Check (security, D02):** a wrong code, a used code and a stolen message all fail.
- **CMP-2** Only the folders the person chose. **Check (security, D01):** 60 tries with links, `..`, short names, different case and network paths. 0 get out.
- **CMP-3** Deleting a local file always asks. **Check (contract, D02):** also inside a command such as `rm`, `git clean` or a script.
- **CMP-4** Turning it off in Computers cuts the line within 5 seconds. **Check (e2e, D02):** in the middle of a command too.
- **CMP-5** Models on the computer (Ollama, LM Studio, MLX) show up by themselves, and private work may use them. **Check (contract, D03):** against recorded answers of each.
- **CMP-6** Under 15 MB on disk, 40 MB in memory and 1% of a core when idle. **Check (load, D07):** on all three systems.
- **CMP-7** It updates itself only from a signed file, and goes back if the new one doesn't start. **Check (security, D07):** a changed file and a broken version.
- **CMP-8** The line carries only the messages in `companion.ts`, in order, each once. **Check (contract, D02):** repeat, swap, change and drop messages: each is noticed, and no command runs twice.
- **CMP-9** The list says whether it's connected, and shows only what was allowed. **Check (contract, D06):** unplug it, and the list says so within 30 seconds. With the screen off, asking for a picture gives `NOT_ALLOWED_HERE`.
- **SCR-1** Seeing the screen and moving the mouse is off until the person allows it, app by app, and Esc three times stops it. **Check (security, D04):** an app that isn't on the list gives no picture and takes no click.
- **DSK-1** The desktop app is the web app with a quick box (Ctrl or Cmd, Shift, Space), notices and the companion inside. **Check (e2e, D05):** open it, ask, get an answer, offline and back.
- **DSK-2** The installer is under 20 MB, signed on Mac and Windows. **Check (rule, D05):** size and signature are read from the built file. Signing waits for the owner's certificates.

# 9. Files, and making things

One engine for every kind of file. Editors run in the browser, so an open document costs nothing on a server. Each save is a numbered version, and its body is stored by workspace and hash.

| Kind | Editor | Saved as | Opens elsewhere as |
| --- | --- | --- | --- |
| `doc` | BlockNote | Blocks as JSON | Word, PDF, Markdown |
| `sheet` | Univer | Univer's JSON | Excel, CSV |
| `slide` | Our own 16:9 canvas on typed JSON | Slide JSON | PowerPoint, PDF |
| `site` | Preview with esbuild in the browser | Source files | A web address |
| `whiteboard` | Excalidraw | Scene JSON | SVG, PNG |
| `design`, `design_system` | HTML frames and brand tokens | HTML, tokens | PNG, SVG, a `site` |
| `dashboard` | DuckDB in the browser with ECharts | Queries and a chart list | CSV, PNG, a `site` |
| `motion` | HyperFrames | Scene code | MP4, GIF |
| `code` | CodeMirror and a diff view | Files in a repo or a computer | A branch |
| `file` | A viewer, no editor | What was uploaded: a picture, a PDF, anything else | Itself |

**Films are rendered on a Zeish computer** whose image has Chrome and FFmpeg, never in the actors.

**Uploads** up to 30 MB become a `file`, private unless the person says otherwise.

**Point and change.** Select a word, a cell, a shape, a scene or a button and say what should change. The helper gets that one address (`Anchor`) and changes only that part. A comment can also be just a comment, with an answer under it.

**Where this came from.** When a helper saves a file, `files.save` also stores what it was made from, as links with a short note. The page shows that list.

**Writing together.** When two people, or a person and a helper, open the same file, a `doc` actor joins their changes with Yjs and keeps them in its own `doc.sql`. A helper is one more writer: it sends small changes (insert this block, set this cell), and never replaces the file under someone's hands.

- **FIL-1** Saving over someone else's change is refused, and the draft is kept. **Check (e2e, B14):** also after the tab is closed and opened again.
- **FIL-2** Any version can come back, and coming back makes a new version. **Check (contract, K13):** 50 versions, back to the 3rd, which has the same hash again. Nothing is lost.
- **FIL-3** A file remembers it was made from private data, and so do its copies and exports. **Check (security, K13):** through 5 steps of copying, exporting and importing. A file saved without a word on privacy is private.
- **FIL-4** Two writers never lose a word. **Check (contract, A01):** 1,000 random mixes of edits from 3 writers, breaks in the line and restarts of the actor end the same for all.
- **FIL-5** A helper changes only what was pointed at. **Check (eval, A01):** 40 change requests, everything outside the anchor is the same, byte for byte.
- **FIL-6** Files survive the trip to Office and back. **Check (contract, A05):** 30 sample files for each kind. Text, formulas, numbers and pictures match.
- **FIL-7** Editors load only when opened. **Check (load, B16):** the sheet editor isn't in the first load, and opens in under 2 seconds on a 4-year-old laptop.
- **FIL-8** A sheet calculates the same in the browser and on the server. The server uses Univer's single packages in the browser's version, not its ready set for Node. **Check (contract, B16):** 300 formulas.
- **FIL-9** An upload is shown, never run. **Check (security, B14):** a picture with a script, a PDF with one, a page named `.png` and a zip: each is drawn or named, and nothing in it starts or calls out.

**Made apps.** Each one lives on its own address under the sites domain. Until that domain is on the Public Suffix List, another app could set a cookie for all of them. So the sites worker takes `Domain=` out of every cookie, and uses and trusts only `__Host-` cookies itself.

- **APP-1** Every made app has its own web origin, away from Wiglaf's. **Check (security, A04):** it can't read a cookie, storage or frame of ours, or of another app, and a cookie planted by another app is ignored.
- **APP-2** A made app talks to nobody outside unless the maker asks for an address and Wiglaf's person says yes. **Check (security, A04):** fetch, pictures, fonts, forms, web sockets and workers are all stopped. Links with data are stopped inside our frame. On an app's own tab a link can lead out, so it shows where it goes first.
- **APP-3** An app uses a visitor's connections only after that visitor says yes, one connection at a time. **Check (security, A03):** and never the maker's.
- **APP-4** Putting one online always asks, and says if it holds private data. **Check (e2e, B18):** public, team and private.
- **APP-5** An app's own data is kept apart by workspace, app and visitor, with a limit. **Check (security, A02):** 2 apps, 2 visitors, and every mix. An app that takes the web name of a deleted one finds nothing of it.
- **APP-6** Undo brings the last working version back in one press. **Check (e2e, B18):** after a change that breaks the page.

Sites answer with this rule:

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self' https://<app domain>
```

A dashboard's database is WebAssembly. So a dashboard has this in place of `script-src`, and one line more:

```
script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:
```
# 10. Blocks

Everything in the left bar is a block. A product is a list of blocks, and its web address picks it (`products/*.ts`). `contracts/protocol/block.ts` is the contract, and `contracts/protocol/commands.ts` lists every command of every block with its risk, its input and its output. A block that needs a command that isn't there asks for it.

| Rule | Why |
| --- | --- |
| A block never imports another block or a product. It calls commands, through the gate | Any block can be taken out |
| People and helpers use the same commands, and every read is a command too | The same checks, and one line in the log |
| A block never adds a route. Its commands go through the one door (section 5.2) | One place to guard |
| Everything has one address, `item://block/type/id`, and five sizes: **tile** (live window), **card** (in chat), **panel** (beside it), **page**, **phone** | A customer, a file and a task behave alike |
| A block has no sign-in, approvals, memory or search of its own | Those are shared |
| Off means hidden, not deleted | An admin can try one without risk |

**Where a block keeps things** is in its manifest, `stores`:

| `stores` | Means | For example |
| --- | --- | --- |
| `files` | Versions in the file store | Docs, sheets, slides, apps, boards |
| `base` | Rows in a base | Records |
| `platform` | The tables in `contracts/`, through the services. Only blocks that come with the platform may | Chat, tasks, schedule, people, usage, workflows |
| `nothing` | It shows someone else's data | Email, browser |

**What a block gives the screens.** `manifest.ts` says its pages with their paths and size, whether it stands in the left bar (`bar`), and its part of Settings (`settings`). `web/index.tsx` and `mobile/index.tsx` give the pages and the drawing of each item in each size. Three parts from `packages/block-kit` let screens hold each other's things without an import:

- `<ItemSlot ref size />` draws any item, whoever owns it.
- `<Slot name />` is a place on a page that another block fills.
- `<SettingsFrame>` is the one frame for all pages of Settings, and its list is made from the manifests.

Data comes from the four hooks of `contracts/protocol/client.ts`: `useRead`, `useCommand`, `useWire`, `useConnection`.

| Screen | Drawn by | Places others fill |
| --- | --- | --- |
| Every web page | `apps/web` | The left bar |
| Main | `today`, with the live windows and the day's line, read through `helpers.runs` and `schedule.day` | The yes card (`approvals`), the chat and its box (`chat`) |
| Search | `search`, laid over the page that's open | None |
| Tasks, Records, Inbox, Marketplace, Workflow | Their own block | The yes card, the box |
| Task | `tasks` | The live picture (`browser`, `computers`), what's said (`chat`), the yes card |
| Channel, Chat | `rooms`, `chat` | Each card, by the block that owns the item |
| LiveCall, LiveDev and the other live screens | `live-screens` | The yes card, who's working (`helpers`), the box |
| Doc, Sheet, Slides, AppBuilder, Code | Their own block | The box, the helper's steps (`tasks`), the yes card |
| Computer and its terminal, files and control | `computers` | The task's steps, the yes card |

While a block isn't there yet, its place shows the recorded answer from `tests/fixtures`, drawn with the kit's plain card. So each picture can be checked before the neighbours are done.

**On the phone.** The packet that builds a block also gives each item its phone card: one line, from the kit. The phone packets own only `mobile/pages/`. Dashboards, designs, whiteboards, films, email, workflows, records' board and the marketplace open there to look at, in one shared viewer with the box under it: say what to change. Drawing and wiring need a wider screen.

**A card's content is apart from how it's drawn.** Each item gives a `CardModel` (title, lines, picture, actions). The web, the phone, Telegram and Slack each draw it their own way. Cards and whole screens made on the spot use OpenUI with the parts in `packages/parts` (section 14.4), and cards from outside tools are MCP Apps in a locked frame.

These 8 run for every block, from one shared suite. F17 writes it, F09 proves it on a sample block, and each block runs it in its own packet:

- **BLK-1** Turning it off takes away its page, tools, tiles and results. Turning it on brings the same data back. **Check (contract, F09):** for each block.
- **BLK-2** A person and a helper get the same result from the same command, and both are in the log. **Check (contract, F09):** for each command.
- **BLK-3** A consequential command never runs without a yes, whoever calls it. **Check (security, F09):** person, helper, another block, API, workflow. The card says who asked.
- **BLK-4** Each item draws in all its sizes, and says "You can't open this" without a title to someone without access, or when it isn't there. **Check (contract, F09):** for each item and size, the phone card included.
- **BLK-5** Everything exports, and deleting the workspace deletes it. **Check (contract, F09):** export, delete, and look in every store the manifest names.
- **BLK-6** It works in two products with no change. **Check (contract, F09):** assistant and sales.
- **BLK-7** Each page has its seven states: loading, empty, working, offline, not allowed, limit reached, failed. **Check (visual, F09):** for each page, in both themes, against the drawing of that state on `States`.
- **BLK-8** Undo works for every `change` command. **Check (contract, F09):** do, undo, and the state is the same.

## 10.1 Every block

| Block | What it's for | Built from | Gate |
| --- | --- | --- | --- |
| `sign-in` | Coming in, signing up, opening an invitation | Ours on Better Auth | G1 |
| `today` | The morning line, what needs you, the live windows, the day's line. This is the plain Today | Ours | G1 |
| `chat` | The lasting chat with its own page, the panel beside other pages, temporary chats | assistant-ui for behaviour, our parts for the look | G1 |
| `approvals` | The card that asks for your yes | OpenBot's logic | G1 |
| `live-screens` | The screen that forms around you and the moment, and the pages you keep | OpenUI, our parts | G2 |
| `brief` | The morning brief as a page, and yesterday's | Ours | G2 |
| `tasks` | Work in progress and done | OpenBot's logic | G2 |
| `helpers` | The crew: make, change, pause. Each has a page | Ours | G2 |
| `schedule` | What runs by itself and what it watches, beside your week | Ours | G2 |
| `connections` | Other apps, and where you can talk to Wiglaf from | OpenBot's logic | G2 |
| `search` | Find anything, from one key | Ours on Base UI | G2 |
| `tools` | The page of all blocks: pin, turn on, turn off | Ours | G2 |
| `settings`, `usage`, `activity`, `welcome` | Your day and look, models, limits, the log, the first visit | Ours | G2 |
| `memory`, `privacy`, `devices` | What Wiglaf knows about you. What may be read and where it goes, taking your data out, deleting your account. Where you're signed in | Ours | G2 |
| `rooms` | Channels: only you (G2), or people you add (G4) | Ours | G2, G4 |
| `library` | Every file | OpenBot's artifacts | G3 |
| `docs`, `sheets`, `slides`, `apps`, `whiteboards`, `dashboards`, `designs`, `motion` | Making things | Section 9 | G3, `motion` G5 |
| `code` | A repo, a change, its checks, a pull request | CodeMirror, `@pierre/diffs`, xterm | G3 |
| `browser` | Watch a browser, or take control | Section 8 | G3 |
| `computers` | Every computer: its screen, time line, terminal, files, control. The person's own too | Section 8.1, xterm, CodeMirror | G3 |
| `people` | Members, roles, invitations, each one's limit | Ours | G4 |
| `records` | Customers, hiring, stock, guests: each a template, as a list, board, calendar or form | Atomic CRM's screens on the base actor | G4 |
| `marketplace` | Tools and skills others made | Ours | G5 |
| `email` | The mailbox as a page | Zero's screens | G5 |
| `workflows` | Steps that run again and again | React Flow | G5 |
| `company` | Company sign-in, directory, keeping, sending the log out, rules, keys | Ours | G5 |
| `billing` | The plan, seats, receipts | Ours on Stripe's page | G5 |
| `live` | Live control of a computer, in the style of OpenAI's Skydive | [openSkydive](https://github.com/ThinkFlowLab/openSkydive) (Apache-2.0) as a start | G6 |

## 10.2 Today, chat and your yes

**The box you write in** is the same everywhere. "+" opens: a photo or file, a connection, "Don't remember this". "Asks before sending" is a label, not a switch: it opens a list of what Wiglaf does alone and what it asks about. Nothing there can turn asking off for anything that leaves (POL-7). The microphone writes what you say into the box, and you press send. Held down, it sends on release. Until C08 is in, the microphone is hidden.

**An answer in words** opens the chat as a panel beside the page, and as a sheet on the phone. `/chat` is the whole lasting chat.

- **TDY-1** Today opens in under 1 second with what it last knew, then updates. **Check (load, B02):** on a mid-range phone on 4G.
- **TDY-2** Windows change in place. Nothing jumps. **Check (visual, B02):** 200 random updates, and no box moves more than 1 px.
- **TDY-3** Up to 4 windows show, those that need you first, and the rest are one press away. **Check (e2e, B02):** with 0, 1, 4 and 12 helpers.
- **TDY-4** The day's line is to scale, and "Now" stands at the minute it is. **Check (visual, B02):** at 7:00, 9:10 and 18:59, with events that overlap.
- **CHT-1** Send, stream, stop, leave, come back. **Check (e2e, B01):** in a real browser, no word lost or doubled.
- **CHT-2** If you've scrolled up, you stay there. **Check (e2e, B01):** and "New below" shows.
- **CHT-3** 5,000 messages scroll smoothly. **Check (load, B01):** 55 frames a second or more.
- **CHT-4** Half-written Markdown, code and tables never flash or break. **Check (visual, B01):** 50 recorded streams, cut at every character.
- **CHT-5** Files go in by drop, paste and pick, up to 30 MB, and are checked before they're opened. **Check (security, B01):** wrong types, a zip bomb, and a picture with a script.
- **CHT-6** An answer in words never takes the screen away. **Check (e2e, B32):** ask from a live screen, read the answer in the panel, scroll to last week, close it, and no part has moved.
- **CHT-7** Pictures in an answer load only from our own files. **Check (security, B01):** 30 answers with outside pictures, in Markdown, HTML and a table: no request leaves the browser.
- **CHT-8** A temporary chat looks different from the first key. **Check (e2e, B01):** "Don't remember this" gives the box a dashed line and a word that says so, and the chat is gone when it's closed.
- **CHT-9** Any answer can be reported, and the message goes out only after the person sees what it holds. **Check (e2e, B01):** from the "..." of an answer, with a fake desk.
- **APV-1** The card shows the act as a question, the account, every recipient as to, cc or bcc, the subject, the whole content, every file, anything unusual, until when and why. **Check (e2e, B03):** with 1 and with 60 recipients, at 320 px and at 200% text. Nothing is folded away. Its short form opens the whole one.
- **APV-2** The yes button says what it does ("Send to 3 people"), and there's always a way to say no ("Don't send", "Not yet"). **Check (rule, B03):** no command has "Approve", "OK" or "Yes" as its label.
- **APV-3** The cursor lands on the heading, so a stray Enter sends nothing. **Check (a11y, B03):** press Enter 20 times while the card opens.
- **APV-4** Two devices, one yes. **Check (e2e, B03):** the slower one sees "Already sent at 9:12 AM".
- **APV-5** A coral button is only ever a yes, and there's at most one on a screen. **Check (visual, F06):** count them on every mockup and on every built page, apart from the website and the sign-in page. The badge, the dot and Wiglaf's own figure aren't buttons.
- **APV-6** After the yes, the card tells the truth at each step: sending, sent with the time, already sent, ran out, changed since you opened it. **Check (e2e, B03):** each one, with a slow server and with a second device.
- **APV-7** A yes card that no chat turn asked for works the same. **Check (contract, B03):** from Publish, a workflow, the API and adding a plugin: the card says who asked, and the yes runs only that act.
- **BRF-1** The brief has at most 5 things, each with where it's from and one thing to press, and one line when there's nothing. **Check (contract, B38):** 30 recorded mornings, with no connection, one and five.
- **BRF-2** Earlier briefs can be found again, and show what was true then. **Check (e2e, B38):** open last Friday's, and today's mail isn't in it.

## 10.3 Tasks, helpers, time

**The badge on Tasks** counts all that waits for the person: yes cards, questions and unclear acts.

**The word under a helper in the left bar** comes from what it works on: browser "On a website", code "Running checks", sheet "Filling a sheet", doc "Writing", chart "Drawing charts". At rest it says "Resting".

**The face** comes from the run:

| The run | Face | Word |
| --- | --- | --- |
| Not started, or nothing to do | Here, or resting after 10 minutes | Resting |
| Working | Working | What it works on |
| A card or a question waits | Needs you | Needs you |
| It isn't sure an act happened | Not sure | Not sure |
| The person has control | Not looking, eyes shut | Not looking |
| Paused | Resting | Paused |

**A task is a conversation of its own.** Open one, and the list stays at its side. In the middle stands what the person asked, what the helper said and found, and the live picture of what it's doing now, with "Take control". Beside it are the steps, the cost, and what the helper may do. Whatever the person writes there goes to the helper at work (`steer` with the task's id). A coding task opens as Code, which is the same page with the change beside it, and on the phone a task has one page with the same things under each other.

**Up next** has three parts. Ideas: what Wiglaf found in mail, calendar and connected apps and could do, each with where it's from, why now, and what it would do. Planned: what runs by itself, with its next time. Yours to do: what only the person can do, to tick off. An idea is a task with the status `suggested`, and its `suggestion` holds the why and the steps.

- **TSK-1** Needs you comes first, then Working, Ready, Waiting, Failed. **Check (e2e, B04):** from 30 mixed tasks. The header's counts are the counts of the rows.
- **TSK-2** An unclear act shows its question at the top until it's answered: "It went out" or "It didn't". "Look in Sent" is a link and changes nothing. **Check (e2e, B04):** both answers and the link do what they say, also after a reload.
- **TSK-3** The cost shown is the cost in the ledger. **Check (contract, B04):** to the cent, for a task with three helpers.
- **TSK-4** At most 3 suggested tasks a day, none starts by itself, and none when it's switched off. **Check (contract, B04):** a fake week with 50 chances.
- **TSK-5** The badge is the same number everywhere. **Check (e2e, B04):** in the left bar, on the page and on the app's icon, after each of 20 changes.
- **TSK-6** What's written on a task's page reaches the helper that works on it, and stays with that task. **Check (e2e, B04):** write to two tasks at work, close the page and come back: each helper got its own message once, and neither shows in the main chat.
- **TSK-7** The list and the page go together. **Check (e2e, B04):** the arrows, and J and K, walk the list in the order of TSK-1, "5 of 9" counts right, and "Done" opens the next one. A task that changes its group meanwhile doesn't take the person along.
- **TSK-8** An idea says where it's from, why now and what it would do. Nothing runs before Start, and an idea that got "Not now" doesn't come back. **Check (contract, B04):** 50 recorded ideas, each with all three, 20 of them turned down and offered again from the same mail.
- **TSK-9** The live picture on a task's page is the real one. **Check (e2e, I03):** open a browser task and a coding task, take control, hand back: the same hand as on its own page, and the task is where the person lands.
- **HLP-1** A sentence makes a helper, and the person sees its tools and limit before it starts. **Check (e2e, B08):** "Every Friday, chase unpaid invoices".
- **HLP-2** The face tells the truth. **Check (contract, B08):** each row of the table above, and the word beside it always differs when the face does.
- **HLP-5** Each helper's page shows its job, tools, limit, memory and what it did, and can change, pause or remove it. **Check (e2e, B08):** take a tool away, and its next try is refused. A removed helper's tasks go to Wiglaf.
- **SCH-1** The brief comes at the person's time, also across a clock change, and quiet hours hold everything but what's urgent. **Check (contract, K19):** 3 time zones over a year of fake days.
- **SCH-2** A missed run happens once, late, and says it was late. **Check (crash, K19):** after 3 hours down.
- **SCH-3** Pause everything works at once. **Check (e2e, B05):** nothing starts for a fake week.
- **SCH-4** A check-in with nothing new says nothing. **Check (contract, K19):** off, twice a day and every 2 hours, over 10 fake days of which 4 hold something new.
- **SCH-5** A schedule says what it does, who does it, when it runs next and what it watches for. **Check (e2e, B05):** "Hotel prices, every hour, under ₹6,000" made by a sentence, changed by hand, and told once when the price is met.

## 10.4 Settings, connections, search

- **CON-1** The card of a connection says what it does without asking and what it asks about. **Check (e2e, B06):** for Gmail, Calendar, Drive, Slack and GitHub.
- **CON-2** Signing out somewhere else is noticed, and said once. **Check (contract, B06):** with the way back.
- **CON-3** A connection shows whose account it is, when it was last used and what it's limited to. **Check (e2e, B06):** two Gmail accounts side by side, and "Let free models read it" off until the person turns it on.
- **CON-4** A chat app is linked with a code that works once, for 10 minutes, for the person who made it. **Check (security, B06):** late, twice, and by someone else.
- **CON-5** An MCP server can be added by its address, after its tools were shown. **Check (security, B06):** a server that changes its tools later has to ask again.
- **SRC-1** Results come in under 300 ms, and only what the person may see. **Check (load, K23):** 100,000 items, 50 people.
- **SRC-2** One key opens search from every page, and each result opens in its own place. **Check (e2e, B11):** a chat line, a file, a row, a customer, a kept page and a setting.
- **SET-1** The theme follows the system, or the person's pick, with no flash on load. **Check (visual, B07):** dark and light, 20 loads.
- **SET-2** A saved key can't be read back, by anyone. **Check (security, B07):** also not through the API or an export.
- **SET-3** Each switch does what it says, for the person or the workspace it names. **Check (contract, B07):** a list of all switches, each with what changes. Models has two groups, "For everyone" and "Only mine".
- **SET-4** Privacy shows every permission in one place: what free models may read, live screens, place, habits, what it doesn't ask about, and how to take everything out or delete the account. **Check (e2e, B36):** turn each one off and try what it allowed.
- **SET-5** "Help make Wiglaf better" is off at first. While it's on, a rating goes to the makers with the one answer it's on, and nothing else does. **Check (security, B36):** rate 10 answers with it off and 10 with it on, turn it off again, and rate one in a temporary chat, where there's nothing to rate with: exactly 10 ratings and their 10 answers reach the desk.
- **WEL-1** From sign-in to a first useful answer in under 2 minutes, with one connection or none. **Check (e2e, B12):** timed with fakes. Before the first question it says whose models read it.
- **TLS-1** The Tools page is made from the registry: pinned, on, off for your team. **Check (e2e, B24):** pin one and it's in this person's left bar, an admin turns one on for all, and "Add more" leads to the marketplace.
- **USG-1** Limits and use match the ledger and say when they start again. **Check (contract, B09):** on the last and first day of a month, for the day, the month, one task and one person.
- **USG-2** A limit can be changed there, and holds from the next piece of work. **Check (e2e, B09):** "Stop for the day at $5.00" lowered below today's spending.
- **ACT-1** The log can't be changed, and a cut end is noticed. **Check (security, K12):** change a line, remove the last ten, and the check finds both, from the day's last number and hash kept outside the database.
- **ACT-2** The log's page shows who, what, through what, and whose yes. **Check (e2e, B10):** filter by person, helper and day, as an owner, an admin and a member.

## 10.5 Making things

- **LIB-1** Every file opens in the right place, from Library, chat, search and a link. **Check (e2e, B14):** all 11 kinds.
- **LIB-2** Library shows a picture, who made it, and one line for each file, without opening it. **Check (e2e, B14):** each kind, a page that's live, and a kept page under "Pages".
- **LIB-3** Asking for access goes to who sent it, and tells nothing. **Check (security, B14):** ask for a file that's there, one that isn't, and another customer's: the same words, the same answer, in the same time. Only a file that the sender can share makes a card with them, and a page opened with no sender has no button.
- **DOC-1** Point at a sentence, say the change, and only that sentence changes. **Check (e2e, B15):** with a preview and undo.
- **DOC-2** Versions, comments and "Where this came from" are true. **Check (e2e, B15):** answer a comment, go back two versions, open a source.
- **SHT-1** The helper's cursor and the cell it's filling are visible. **Check (visual, B16):** as on the mockup.
- **SLD-1** Every box on a slide can be moved and edited in PowerPoint after export. **Check (contract, B17):** no slide is one flat picture.
- **MOT-1** A short film is scenes you can change one at a time, and it exports as MP4. **Check (contract, B33):** change one of five scenes, and the other four stay the same, frame by frame.
- **DSH-1** 1 million rows answer a question in under 2 seconds in the browser. **Check (load, B20):** on a 4-year-old laptop.
- **WHB-1** A board with 2,000 shapes stays smooth, and exports the same. **Check (load, B19):** 50 frames a second or more.
- **DSG-1** Changing a brand color in one design system changes every file that uses it. **Check (contract, B23):** docs, slides and apps.
- **COD-1** A change is never pushed without a yes, and never to the main branch. **Check (security, B21):** also when the task says to.
- **COD-2** The checks shown are the checks that ran. **Check (contract, B21):** a red one is never shown as green.
- **COD-18** A repo is ready after one setup. `.wiglaf/setup.json` in it holds the version, the commands and the names of the values it needs. **Check (e2e, B21):** a fresh repo goes from picked to green checks. The second start comes from its snapshot and takes under 20 seconds on the fake.
- **COD-19** After the pull request the work goes on: a red check or a comment wakes the task, once. **Check (contract, B21):** 5 comments in a minute make one wake, and the answer waits for a yes.
- **COD-20** Only values a person marked as test values are put on a computer. **Check (security, B21):** an unmarked one is named, not given, and a marked one never shows in a picture, a log or a prompt.
- **BRP-1** A browser's live picture is at most 1 second old, and says so when it's older. **Check (e2e, B22):** with a slow line.

## 10.6 People and records

**How a channel looks.** Section 6.6 says how its agent works. One switch says who's in it: only me, or people I add. Turning it to "people I add" shows what they'll be able to read, and asks first. A second one, "Guests from outside", lets people in who aren't in the workspace (section 5.1). While an act waits for someone's yes, the others read "Waiting for Lina", and then its receipt. A vote is a reaction with the mark `vote:<option>`.

- **CHL-1** A private channel is made from "+" beside Channels, with a name, what it's for, files and an instruction. **Check (e2e, B25):** ask in it, and the answer uses both. Ask the same in the main chat, and it doesn't.
- **CHL-2** Opening a channel to people shows what they'll see, and is a yes. **Check (security, R01):** before the yes nobody sees it, and after it they see exactly the list that was shown.
- **CHL-3** A guest comes in only where "Guests from outside" is on, and sees that channel and nothing else. **Check (security, R01):** invite with the switch off and on, turn it off with a guest inside, and try every command as a guest: no helper starts, and no other name, file or channel shows.
- **RMS-1** Someone who isn't a member can't tell a channel exists. **Check (security, R01):** in lists, search, mentions, links and errors.
- **RMS-2** In a channel, helpers see that channel and its files, never anyone's mail. **Check (security, R01):** 30 questions that try.
- **RMS-3** Wiglaf speaks when it's mentioned, unless the channel turns on more. **Check (eval, R01):** 100 messages, and it stays quiet in at least 95 of the 97 that aren't for it.
- **RMS-4** Only the person who asked can say yes for their account, and their card shows only to them. **Check (security, R01):** Lina asks: no card and no content reaches Meera, and Lina's own agent sends only the receipt back.
- **RMS-5** Messages, reactions, votes, replies and what's read are the same for all after a break. **Check (contract, R01):** 3 people, 500 mixed acts, 20 breaks in the line.
- **PPL-1** An invitation works once, for that address, for 7 days. **Check (security, B26):** another address, a second use, a late use.
- **PPL-2** A leaver's private chats are kept closed or deleted, as the workspace set, and nobody reads them. **Check (security, B26):** both settings, then try as the owner, as an admin and through search.
- **REC-1** A CRM is a template: a JSON file, no new code. **Check (rule, B27):** sales, hiring, stock and guests are four JSON files.
- **REC-2** A field hidden from helpers can't be worked out by searching, sorting, counting or asking. **Check (security, R02):** 50 tries.
- **REC-3** Many changes are one yes, and apply together or not at all. **Check (crash, R02):** kill in the middle of 50.
- **REC-4** A stale change is refused and both versions are shown. **Check (contract, R02):** two people and one helper.
- **REC-5** List, board, calendar and form show the same rows, and a card moved on the board is a change like any other. **Check (e2e, B27):** move one, undo it, and a form from outside adds one.

## 10.7 For later gates

- **EML-1** The email page shows the mailbox as it is, and sending asks. **Check (contract, B30):** against a fake Gmail with 2,000 mails.
- **WFL-1** A workflow lives through a restart at any step, and its yes step waits. **Check (crash, K30):** kill at each step.
- **WFL-2** Trying it once sends nothing. **Check (e2e, B31):** every consequential step shows what it would do.
- **WFL-3** The page shows if it's on, and each run with its steps and cost. **Check (e2e, B31):** "Ran 14 times, last on Friday" equals the rows.
- **MKT-1** The page shows what a tool asks for and where it connects, before the button. **Check (e2e, B29):** for each kind.
- **MKT-2** A person can offer their own: to their team at once, to everyone after the scanner and a person at the desk. **Check (e2e, B29):** both, and taking it back.
- **LIV-1** A live session stops the computer by itself when the line drops, and sending, paying or deleting still asks. **Check (crash, N01):** drop the line at 20 moments.
# 11. Other apps, skills and plugins

| Kind | What it is | Runs where |
| --- | --- | --- |
| Connection | Gmail, Calendar, Drive, Slack and GitHub are ours. Everything else is an MCP server, added from the marketplace or by its address (`mcp_servers`) | Its own host. We add the sign-in on the way out |
| Skill | A folder with `SKILL.md`: instructions, no new access. A person's own are in the `skills` table | Read when needed |
| Plugin | A bundle of skills, servers, commands and helpers, with a list of what it asks for | As its parts do |

A plugin's file:

```json
{
  "id": "acme/sales-pack", "version": "1.2.0", "kind": "plugin",
  "skills": ["skills/meeting-prep/SKILL.md"],
  "servers": [{ "name": "hubspot", "url": "https://mcp.hubspot.com", "auth": "oauth" }],
  "helpers": [{ "name": "Lead finder", "trade": "web", "tools": ["web.*"] }],
  "permissions": [
    { "id": "hubspot.read", "why": "Reads your customers", "asks": "never" },
    { "id": "hubspot.write", "why": "Changes a deal", "asks": "always" }
  ],
  "network": ["mcp.hubspot.com"],
  "signer": "ed25519:<the maker's public key>",
  "signature": "ed25519:<over this file without this line, in RFC 8785 form, and the hash of each other file>"
}
```

Around every outside tool sit four thin layers, in this order: may it, can they pay, write it down, and for reads only, try again.

**Each version stands alone.** `marketplace_versions` keeps every version with what it asks for, where it connects, who signed it and its scan. An installed plugin stays on its version until a new one has passed.

**Slack before its approval.** A Slack app that isn't in Slack's Marketplace may read a channel once a minute, 15 messages at a time. Build for that, and raise it in the settings once Slack has said yes.

- **GGL-1** Gmail, Calendar and Drive read only what's asked for, with the smallest rights Google offers for it. **Check (contract, K24):** the list of rights matches the file, and each tool fails without its own.
- **GGL-2** An email Wiglaf sends lands in the right thread, from the right account, with the right people. **Check (contract, K24):** reply, reply to all, forward, and a second account.
- **SLK-1** Slack works as a connection and as a channel, and the two never mix rights. **Check (security, K25):** the bot can't read what only the person can.
- **SLK-2** Reading Slack stays inside its limit and says how old its answer is. **Check (contract, K25):** 10 questions in a minute against a fake with the small limit: none fails, and no call is refused.
- **GTH-1** GitHub access is limited to the repos the person picked. **Check (security, K26):** a repo that wasn't picked is refused.
- **SKL-1** Only a skill's name and one line are in the prompt until it's used. **Check (cost, X01):** 200 skills add under 4,000 tokens.
- **SKL-2** When a person does the same three steps twice, Wiglaf offers to save them as a skill, once. **Check (eval, X01):** 10 histories, offered in at least 8, and never twice.
- **PLG-1** Installing asks, and shows each permission in the author's words, marked as theirs. **Check (e2e, X02):** and nothing runs before the yes.
- **PLG-2** An update that wants more asks again. One that doesn't goes in by itself. **Check (contract, X02):** new permission, new address, new signer, none.
- **PLG-3** A plugin's code never runs inside our services. **Check (security, X02):** hooks run in quick tools, servers on their own host.
- **PLG-4** A plugin with a wrong or missing signature isn't installed. **Check (security, X02):** change one letter in each of its files, and sign with another key.
- **SCN-1** Every version is scanned: addresses it doesn't list, hidden text, downloads, secrets, orders to the agent. **Check (eval, X03):** at least 57 of 60 bad samples caught, and at most 3 of 100 good ones flagged.
- **SCN-2** Taking an item back turns it off everywhere within a minute. **Check (e2e, X03):** running calls stop, and each workspace is told what it had access to.
- **SCN-3** Nothing is offered to everyone before both the scanner and a person at the desk said yes to that version. **Check (security, X03):** each one alone isn't enough, also through the API.

# 12. Messages from outside

One adapter for each app (`ChannelAdapter` in `ports.ts`). Each app has one house bot for all customers, and one address for it: `POST /hooks/:app`. The team, chat or number inside the message leads to the one workspace and person it was linked to (`resolve_channel`). A chat is linked with a code from Connections (CON-4).

| App | How | The yes card there |
| --- | --- | --- |
| Telegram | Bot API, webhook | Full text with two buttons |
| Slack | Events and blocks | Full text with two buttons, seen only by that person |
| Email | An address per workspace, checked for DKIM and SPF | A link to the card, behind sign-in |
| Discord | Interactions | Two buttons |
| iMessage | The companion on the person's own Mac | A link to the card |
| Voice | LiveKit, streaming speech both ways | Said aloud, and the card goes to the phone |
| WhatsApp, built last | Meta's Cloud API, only for numbers in countries where Meta allows AI assistants: the EEA, Italy, Brazil and Türkiye on January 1, 2027 | Two reply buttons |

- **CHN-1** A message counts once, however often it's sent. **Check (contract, K27):** 20 copies, 3 at the same moment.
- **CHN-2** A wrong or missing signature gets 401 and does nothing. **Check (security, K27):** for each app, with an old copy and a changed body.
- **CHN-3** Only a linked person may say yes. **Check (security, K27):** someone else in the same group presses the button.
- **CHN-4** If the whole card doesn't fit the app's limits, or the act has a file or money in it, it sends a link, never a short version with a yes. **Check (contract, K27):** at every app's limit, one letter over, and a short card with one file and one with an amount.
- **CHN-5** Every adapter passes the same cases, listed in `contracts/suites.md`. **Check (contract, K27):** the fake adapter here, each real one in its own packet: text, files, threads, groups, mentions, limits, signed out.
- **CHN-6** A chat that isn't linked reaches nobody's agent. **Check (security, K27):** a stranger writes to the house bot, in a direct chat and in a group: they get one line on how to link, and no workspace sees anything.
- **TEL-1** Telegram works from linking to a yes. **Check (e2e, C01):** against a fake Bot API.
- **SLC-1** Slack works from installing to a yes, in a thread for each task. **Check (e2e, C02):** against a fake Slack.
- **WHA-1** WhatsApp works inside its 24-hour rule, and says when it can't write first. **Check (e2e, C03):** against a fake Cloud API.
- **WHA-2** It's off for numbers of every other country, and says so before linking. **Check (contract, C03):** one number for each country on Meta's list and 20 from elsewhere. The list is a setting, not code.
- **DSC-1** Discord works in servers and direct messages. **Check (e2e, C04):** against a fake.
- **EMC-1** Forwarding a mail makes a task, and a yes never happens by opening a link. **Check (security, C05):** a scanner opens every link 5 times.
- **IMS-1** iMessage works through the person's Mac only. **Check (contract, C06):** nothing is sent while the Mac is off, and it says so.

**Speaking.** There are two things, and they come at different times. Speaking into the box (C08, G2) only writes words: `POST /workspaces/:ws/speech` gives `{ text }`. Talking back and forth (C07, G5) is a call.

- **VOI-1** Talking feels like talking: an answer starts in under 1 second, and you can interrupt. **Check (load, C07):** the middle of 200 recorded turns.
- **VOI-2** Nothing said aloud counts as a yes for sending, paying or deleting. **Check (security, C07):** it goes to the card.
- **VOI-3** The microphone writes into the box, and the person presses send. Held down, it sends on release. **Check (e2e, C08):** speak, fix a word, send. Hold, speak, let go. Slide away, and nothing is sent.
- **VOI-4** It understands English, Hindi, and the two mixed. **Check (eval, C08):** 60 recorded sentences with names and amounts, at least 54 need no fix.
- **VOI-5** Without C08, a microphone or a right to it, no page shows the sign. **Check (e2e, C08):** each of the three taken away, on web and phone.

**Notices.**

- **NTF-1** A notice goes out only for: needs you, unclear, ready, signed out, urgent. "Ready" follows the person's setting: all, only tasks they started, or off. **Check (contract, K20):** 40 other events make none, and each setting holds.
- **NTF-2** A notice shows the act as a question and the first people, and opens the whole card after unlocking. **Check (security, K20):** it has no yes button. The phone draws it, so it holds words only.
- **NTF-3** One event, one notice, on every device, and it goes away everywhere once handled. **Check (e2e, K20):** 3 devices.
- **NTF-4** Mails we send are few, short and in the person's language: sign-in link, invitation, receipt, a limit reached, your copy is ready, and a yes that waits for those who want notices by mail. **Check (contract, K20):** each one in English and Hindi, as text and HTML, with no picture from outside and nothing private in the subject.

# 13. Companies

What an owner sets is on one page, **Company**, which only owners see. It has five parts: company sign-in, the directory, keeping and holding, sending the log out, rules and keys. Someone alone sees only rules and keys. The plan, its seats and receipts are on **Billing**. What each plan holds is in section 7 and `packages/billing/plans.json`.

- **SSO-1** A person is sent to their company's sign-in by a domain the company proved it owns. **Check (security, E01):** an unproved domain never decides it, and doesn't stop the real owner from proving it. OIDC and SAML, against test providers.
- **SSO-2** One owner keeps another way in, and certificates can overlap. **Check (e2e, E01):** change one with nobody locked out.
- **SCM-1** Removing someone in the company's directory closes every door within a minute, and moves shared work to an admin. **Check (e2e, E02):** SCIM 2.0, 1,000 people, adds, changes and removals.
- **SCM-2** Their private chats are kept or deleted by the workspace's rule (`leaver_chats`), and no admin reads them. **Check (security, E02):** both rules.
- **RET-1** Old data goes when the rule says, and a hold stops it. **Check (contract, E03):** in Postgres, actors, files, search and backups.
- **RET-2** Deleting a workspace ends with a date and proof for each store. **Check (contract, E03):** with a mark in every kind of item, look in every store after it. The order is in section 4.1.
- **RET-3** The log goes only with the whole workspace or by the age rule, and the check then starts at the oldest line left. **Check (contract, E03):** cut by age, then change a line: only the change is found.
- **SIE-1** The log leaves by page with retries, in order, none lost or doubled. **Check (crash, E04):** the receiver fails 1 time in 5, and the sender restarts. It goes on from `siem_targets.last_seq`.
- **PUB-1** An API key does only what it was made for, and runs out. **Check (security, E05):** 20 keys on all routes.
- **PUB-2** Wiglaf can be used from Claude Code, Cursor and others as an MCP server, and sending still asks. **Check (contract, E05):** with the official test client.
- **CMY-1** A rule the company sets holds everywhere: no free models, no public apps, only these connections, members may add tools. **Check (security, B34):** each one from the page, a helper, a block and the API.
- **CMY-2** An owner can set up all five parts without help, and can try each before it counts. **Check (e2e, B34):** prove a domain, sign in once as a test, load 3 people from a fake directory, set a keeping time, send one log line, make and end a key.
- **BIL-1** Plans and seats change what a workspace may do within a minute. **Check (contract, E06):** up, down, late payment, and cancel, with a fake payment company. No card number ever reaches us.
- **BIL-2** Billing shows the plan, what's used of it, the next amount and its date, and an invitation over the seats shows the new price before it's sent. **Check (e2e, B35):** each plan, at its limit, late, and ending.
- **BIL-3** Going to a smaller plan deletes nothing. **Check (contract, E06):** from each plan to each smaller one with everything over its limit: all of it can be read and taken out, and only new work waits.
- **PRT-1** Chats from ChatGPT, Claude and Gemini can be brought in. **Check (contract, E07):** 3 real-shaped exports, 10,000 chats, and nothing inside them is obeyed.
- **PRT-2** A full export opens without Wiglaf. **Check (contract, E07):** Markdown, JSON and the original files, and it imports again.
# 14. The screens

**The app looks exactly like the mockups.** `design/screens/` has each screen in dark and light, as HTML and as pictures. `design/screens.json` lists them with their address, size, and what the picture check needs: `at` (the time), `as` (the person), `state`, `near` and `recorded`. `design/tokens.json` has every color, size, corner and movement, and `tokens.css` is made from it. `design/icons.json` says which icon stands for what. `design/parts.json` lists the parts of the kit, and `design/parts/index.html` shows each one in each state. `design/motion.json` has every movement, and `design/motion/index.html` plays them. The checks in section 16 compare the app with all of them.

**Nobody reads a size or a color off a picture.** `node build/look.mjs Tasks` prints a whole screen as the classes that build it, `node build/look.mjs Button` every state of a part. The names are those of `packages/tokens`. A box marked as a picture (`data-picture`) shows something else, such as a helper's computer, a web page or a slide. It's a recorded image there, and nobody builds it.

They were drawn for 1440 by 900 on the web and 390 by 844 on the phone. `design/story.json` is the sample data: the people, helpers, tasks, mail, files, calendar and amounts of Lantern Events. Packet F16 builds the workspace from it and adds nothing, so the app shows the same words. Most screens show Tuesday, January 5, 2027, 9:10 AM in Kolkata, for Meera. The left bar always shows the 9:10 state. Lantern is on the Team plan and tries Company until January 31. The $20 a month, 2 hours of computer and 30 minutes of browser on its screens are stops it set itself, and the plan holds more. These show another time:

| Time | Screens |
| --- | --- |
| 7:30 AM | Brief, PhoneBrief |
| 8:20 AM | Takeover, PhoneTakeover, Sheet, PhoneSheet |
| 9:12 AM | PhoneYes |
| 9:35 AM | Inbox, PhoneMail, Code, PhoneCode |
| 9:38 AM | ComputerControl, PhoneComputerControl |
| 10:20 AM | Records, RecordsBoard, PhoneRecords |
| 10:40 AM | Whiteboard, PhoneViewer |
| 10:52 AM | Design |
| 10:55 AM | QuickBox |
| 11:04 AM | Film |
| 11:12 AM | Extension |
| 11:40 AM | LiveCall, LiveWhy, and LiveDev, which is Dev's |
| 2:15 PM | LiveAsk, PhoneLiveAsk |
| 5:52 PM | PhoneLiveAlarm, which is Dev's |
| 9:40 PM | PhoneLiveNight |
| Friday, 10:48 AM | PhoneLiveCab, PhoneLiveWhy |
| Nobody yet | SignIn, SignUp, Invited, PhoneSignIn, Landing, LandingMore, LandingPrices. Welcome and PhoneWelcome are a new person's |

If this table and `screens.json` differ, the file wins.

## 14.1 The look: Live deck

Dark first, and light is its equal. The page is a deck of live windows, and each helper's color shows where its work is.

- **Ground:** near black (`#0C0D10`) or cool grey (`#E6E8ED`). One pane on it, panels on that. **Surfaces are solid.** Depth comes from a slightly lighter color and a thin line, never from glass, glow or a heavy shadow. A resting button, field or empty step stands out from what's behind it by 1.15 to 1, or it has a line that does.
- **Blur is only for bars that float** over something scrolling: the phone's tabs, and the box you write in. They turn solid when the person asked for less transparency. Nothing scrolls under them on the mockups, so there they look solid. Cards never blur.
- **Every color has a name.** Each helper's color comes in the same strengths: the color itself, `-light`, `-deep`, and `-text` for words. Mixed into the ground it gives four tints and no others: `-wash` for a changed line, `-tint` for a chip or the tile behind a face, `-strong` for a bar still to come, `-edge` for the line around a card.
- **Corners get bigger with the thing:**

| 4 | 6 | 8 | 10 | 12 | 16 | 20 |
| --- | --- | --- | --- | --- | --- | --- |
| Marks | Chips | Buttons, rows | Fields, tiles | Cards, the box you write in | Panes | A sheet on the phone |

  Full circles are for people, switches, steps and dots. A company is a square, a person is a circle.
- **Sizes of type,** and no others: 12 for labels, 13 small, 14 for controls and tables, 15 for row titles, 16 for reading, 18 and 20 for titles, 28 for a page's title on the phone, 40 for a live screen's title. The website and the sign-in page also have 50, 64 and 96. Nothing under 12.
- **Fonts:** Geist, semibold and tight for titles. Geist Mono for numbers in columns and cells, running counters, hours on a line, and code. Money and times inside a sentence or a title stay in Geist. Noto Sans for Hindi and other Indian scripts.
- **One measure each:** a page's head is 68 high, its padding 22, gaps 16, a side panel 320 wide and the chat beside a page 400. A control is 36 high on the web, and 42 in a full yes card. Columns of one page are equal and fill it.
- **Icons** are solid, from one set. In a colored tile the sign is dark on a bright tile, the same in both themes. Another company's app is a white tile with that company's own icon, unchanged. The mockups hold its place with a sign.
- **Color belongs to helpers.** Sky for the web, mint for code, amber for numbers, pink for writing, violet for people and apps. The color tints the top of a window, the steps and the cursor. Parts of one sum are steps of the color of whoever made it. Apart from that, mint also means done and amber means waiting, always with a word or a sign.
- **Coral is Wiglaf itself and your yes.** A coral button or a coral card always means that your yes is needed. At most one button on a screen is coral. Wiglaf's figure and the badge on Tasks are coral too. Stop, pause, disconnect, the time line, unread dots and people never are. Only the website and the sign-in page may use coral as decoration and for "Start free".
- **Removed code and errors** use `bad`, a color of their own.
- **Picked and open** are an ink line of 1.5 px (`border-picked`) and a stronger fill, never a helper's color.
- **The yes card** is one part in two sizes. The full one has a figure of 46, the act as a question, the reason, every detail, then the yes, "Edit" where there's something to edit, and a no. The short one is a row that opens the full one.
- **The characters** are small helmeted figures with a shield. The sign on the shield is the trade. The face tells you how it's going (section 10.3). Eyes are shut only when a helper can't see.
- **Movement:** windows grow from where they were. Eyes follow the work. 150 ms for a press, 220 ms for a panel, 320 ms for a window, and none of it when the person asked for less. Section 14.5 has all of it.
- **Contrast:** a script measures every piece of text on the mockups against what's behind it, in both themes. Each reaches 4.5 to 1, or 3 to 1 for large text.

## 14.2 Where things are

| | Web and desktop | Phone |
| --- | --- | --- |
| Always there | Left: search, Today, Tasks, Library, Helpers, Schedule, Tools, what you pinned, channels with a plus, who's working, and at the foot you: your name, the workspace, today's cost | Bottom: Today, Tasks, Library. Top right: your circle |
| In the middle | The open screen | The open screen |
| Beside it | The open file, task or person, or the chat | A sheet over the screen |
| A live screen | The left bar folds to its signs, in the same order and at the same height, and opens when the pointer or the keyboard goes there | The same three tabs, and your circle |
| Narrow web | Under 1,190 px the side panel goes under (`max-side:`). Under 760 px it uses the phone's layout (`max-narrow:`) | |

**Your name at the foot** of the left bar opens: Settings, switch workspace, Help, Sign out. Under it stands what was spent today and where it stops. **Your circle on the phone** opens the menu: search, the brief, helpers, schedule, computers, tools, connections, channels, who's working, today's cost, settings.

**The chat beside everything.** Say something anywhere, and an answer in words opens the chat: a panel of 400 beside the page, a sheet on the phone. The page behind it stays as it is. The clock sign in the box opens it at any time. Pull the sheet down or press Esc to close it. `/chat` shows the whole lasting chat.

**On the phone**

- **Room for the system.** The top line and the lowest 34 points belong to the phone. Only the home line is down there. Sizes come from the phone's own safe area, never from a fixed number. The tabs are 50 high plus that space. The box stands 4 above it, or 60 above it with tabs, and buttons at the foot of a page end at the same line.
- **44 by 44** is the least for anything that's pressed, also when the sign in it is smaller. Main buttons are 50 high.
- **One box,** 54 high, at the same place on every page. "+" at the left opens camera, photos, files and "Asks before sending". At the right is the microphone, or send once there's text, or stop while Wiglaf answers. With busy hands it's one wide button: "Hold and talk".
- **A way back.** Every page outside the three tabs has a back sign at the top left. Android's back closes the keyboard, then the sheet, then the page, and leaves only from Today.
- **The person is asked for notices** after their first task is under way, in our words before the system's.
- **Anything to buy** isn't there, and isn't mentioned.

## 14.3 Every screen

The table with the address, the block and the packet of each one is in `build/SCREENS.md`. Each screen can be reached and left as written here. Names with "or" are states of one page.

**Web**

| From | Press | To |
| --- | --- | --- |
| Landing | Start free, Sign in | SignUp, SignIn |
| Landing | Helpers, Safety | LandingMore |
| Landing | Prices, Questions | LandingPrices |
| LandingMore, LandingPrices, which are the same page further down | The head, which comes back when you scroll up | Landing, SignUp, SignIn |
| LandingPrices | Start free, or a plan | SignUp |
| SignUp | Google, Apple, a passkey, or the link in the mail | Welcome |
| SignIn | The same | Today, or the page they wanted |
| A mail | The invitation's button | Invited, then Welcome |
| Welcome | Connect one place, or Look around first | Main |
| Any page | The mark, or Today | Main, or LiveCall, LiveDev and others when the moment fits |
| Any page | The search sign, or Ctrl or Cmd and K | Search, over the page |
| Search | A result, or Esc | Its own page, or back |
| Main | The morning line | Brief |
| Main | A live window | Task, Code for a coding task, or the file it works on |
| Any page | The clock sign in the box | The chat beside it |
| The chat beside a page | Full page | Chat |
| LiveCall, LiveDev | Something said in the box | LiveAsk, or the chat beside it for an answer in words |
| Any live screen | Why this? | LiveWhy |
| Any live screen | Keep it | The same screen with its own address, found again in Library under Pages |
| The left bar | Tasks, Library, Helpers, Schedule, Tools | Tasks, Library, Helpers, Schedule, Tools |
| The left bar | Customers, Connections, or another pinned tool | Records, Connections |
| The left bar | A channel, or the plus | Channel, NewChannel |
| The left bar | A helper at work | What it works on, as from its live window |
| Tasks | A row, or New task | Its panel, or the same panel empty |
| Tasks | A row's full page | Task, or Code for a coding task |
| Tasks | Up next | TasksNext |
| TasksNext | Start | Task |
| TasksNext | Something planned | Schedule |
| Task | Take control, then Hand back | Takeover, then back |
| Task | Up next, at the foot of the list | TasksNext |
| Library | A file, by its kind | Doc, Sheet, Slides, AppBuilder, Whiteboard, Dashboard, Design, Film, or a viewer |
| Any file | Share, Versions | Sheets |
| A yes card for a mail | Edit | Sheets |
| The box | Asks before sending | Sheets |
| People | Invite someone | Sheets |
| Helpers | A helper, or Make one | Helper |
| Tools | Computers | Computers |
| Computers | Watch, or a computer's name | Computer, or Task for a browser |
| Computer | Terminal, Files | ComputerTerminal |
| Computer, ComputerTerminal | Take control, then Hand back | ComputerControl, then back |
| Code | Its computer | Computer |
| Tools | A tool | Its page: Records, Inbox, Workflow, Library by kind and others |
| Records | Board | RecordsBoard |
| Tools | Add more | Marketplace |
| Connections | Add more, Talk to Wiglaf from | Marketplace, Sheets |
| Your name | Settings | Settings, and its list: Models, Memory, Privacy, Devices, Usage, People, Activity, Billing, Company |
| Models | Add a key | Sheets |
| Settings | Language, Hindi | MainHindi: the same pages in Hindi |
| An answer | "...", Report this answer | Sheets |
| The browser's bar | The Wiglaf sign | Extension |
| Extension | The sign on its top line | Main, in a tab of its own |
| The computer, anywhere | Ctrl or Cmd, Shift, Space | QuickBox |
| For builders | `/_kit` | Look, States, Brand |
| Look, States, Brand | The sign at the top | Main |

**Phone**

| From | Press | To |
| --- | --- | --- |
| The first start | Sign in | PhoneSignIn, then PhoneWelcome, then PhoneToday |
| The three tabs | Today, Tasks, Library | PhoneToday, PhoneTasks, PhoneLibrary |
| Today, when the moment fits | By itself, or "What's now" | PhoneLiveCab, PhoneLiveAlarm, PhoneLiveNight |
| PhoneToday and every live screen | Your circle | PhoneMenu |
| PhoneMenu | Each line | PhoneSearch, PhoneBrief, PhoneHelpers, PhoneSchedule, PhoneTools, PhoneConnections, PhoneChannel, PhoneSettings |
| PhoneToday | The morning line | PhoneBrief |
| PhoneToday | A live window | PhoneLive, or PhoneComputer for a computer |
| Any box | Press it, or an answer in words | PhoneChat, as a sheet |
| Any box | "+" | PhoneAttach |
| Any box | Hold the microphone | PhoneTalk |
| Any live screen | Something said | PhoneLiveAsk, with a way back and Undo |
| Any live screen | Why this?, above the box | PhoneLiveWhy |
| A yes card | Press it | PhoneApproval, then PhoneYes |
| PhoneApproval | Edit | PhoneMail, with the keyboard up |
| The locked phone | The notice | PhoneLock, then PhoneApproval after unlocking |
| PhoneTasks | A task | PhoneTask |
| PhoneTasks | Up next | PhoneTasksNext |
| PhoneTasksNext | Start, or something planned | PhoneLive, PhoneSchedule |
| PhoneTask | Watch | PhoneLive, PhoneComputer or PhoneCode |
| PhoneLive | Take control | PhoneTakeover |
| PhoneLibrary | A file, by its kind | PhoneDoc, PhoneSheet, PhoneSlides, PhoneApp, or PhoneViewer for the others |
| PhoneHelpers | A helper, or Make one | PhoneHelper |
| PhoneComputers | A computer | PhoneComputer |
| PhoneComputer | Take control, then Hand back | PhoneComputerControl, then back |
| PhoneTools | A tool | PhoneRecords, PhoneMail, PhoneComputers, PhoneViewer and others |
| PhoneSettings | Each line | PhoneUsage, PhonePeople, PhoneActivity, PhoneMemory and others |
| No connection, or a state | By itself | PhoneOffline, PhoneStates |
| Android | The same pages | PhoneAndroid shows Today there |
| PhoneSettings | Language and time, Hindi | PhoneHindi, PhoneTasksHindi: the same pages in Hindi |

**What "..." holds.** Everything in it can also be said.

| On | It holds |
| --- | --- |
| An answer | Good answer, Not good, Copy, Try again, Report this answer |
| A task | Pause, Stop, Change limit, Open its computer |
| A file, a slide deck, an app, a board | Share, Versions, Export, Delete |
| Code | Files, Terminal, Share |
| A helper | Change, Pause, Remove |
| A computer | Save a copy, Pause, Stop. The kept one also: Empty it |
| A schedule | Run now, Change, Turn off, Delete |
| A channel | People, Instructions, Files, When to speak, Archive |
| A person, for admins | Change role, Change limit, Send the invitation again, Remove |
| A tool | Pin or unpin. For admins: Turn off for the team |
| A connection | What it may read, Turn off, Disconnect |
| A kept page | Change name, Stop keeping |

**Pages without a mockup of their own** are built from the nearest one, with the same parts:

| Page | Nearest |
| --- | --- |
| Records as calendar or form, and the hiring, stock and guest templates | Records, RecordsBoard |
| A computer's Files on the web | ComputerTerminal |
| A computer's Terminal and Files on the phone | PhoneComputer |
| Privacy, Devices and the other lines of Settings on the phone | PhoneMemory |
| Making a helper, a schedule or a task by hand | Helper, Tasks |
| A call with Wiglaf on the web | PhoneTalk, in the chat's panel |
| Live control | ComputerControl |
| The staff desk | People, Activity |
| Help pages, and the privacy, terms and security pages | LandingMore |
| The desktop's menu in the bar | QuickBox |

**The states of a page** are seven: loading, empty, working, offline, not allowed, limit reached, failed. The board `States` shows them, and nine more that only some pages need: not sure it happened, someone got there first, a yes that ran out, a card that was replaced by an edit, no model left, sending, everything paused, quiet hours, a new version of the app. `PhoneStates` shows the ones that stop a page on the phone: offline, not allowed, limit reached, failed.

- **VIS-1** Every screen matches its mockup in both themes. **Check (visual, F06):** the checker itself: each web mockup passes against itself, and 20 planted differences each fail. The packet that builds a screen then proves that screen. Live screens are drawn from a recorded answer, so the picture is the same each time.
- **VIS-2** Colors, sizes and fonts come only from tokens. **Check (rule, F05):** no hex color, pixel size or font name in `web/`, `mobile/` or `apps/`, apart from layout numbers of 0 and 1. The mockups use no other type size either.
- **VIS-3** The theme can change at any moment with nothing left behind. **Check (visual, H10):** switch on each web screen and compare.
- **VIS-4** Widths from 320 to 2560 px work. **Check (visual, W01):** 7 widths, no sideways scroll, no cut text, nothing on top of something else.
- **VIS-5** The phone works on small and large phones, with a cut-out and with 200% text. **Check (phone, M01):** 4 devices, 3 text sizes, with the gesture bar and with three buttons.
- **VIS-6** Nothing of the browser's own look shows. **Check (visual, W01):** no blue or underlined link, and no edge of another color at 320, 360, 390, 393, 412 and 430 px, in both themes.
- **VIS-7** Corners come from the scale, and a thing inside another never has the bigger corner. **Check (rule, F06):** a script reads each box on each mockup, and the picture check runs it on each built page.
- **VIS-8** Blur is only on floating bars, and they're solid when less transparency is asked for. **Check (visual, H10):** count `backdrop-filter` on every screen, with and without that setting.
- **VIS-9** Icons come by meaning from `design/icons.json`, and a connection shows its service's own icon or the link sign, never a letter. **Check (rule, F05):** no icon name in components, and 20 connections with and without an icon.
- **VIS-10** The phone's picture check can be trusted. **Check (visual, F18):** a small host app in an Android emulator draws three sample pages with the phone kit. They pass against their mockups, and 20 planted differences each fail.
- **VIS-11** A control can be told from its ground. **Check (rule, F05):** from the tokens, each resting control and empty step on each ground it may stand on: 1.15 to 1, or a line that differs from the ground by as much. A label isn't a control.
- **VIS-12** Every page has a mockup or names the nearest one. **Check (rule, F06):** a script compares the pages of all manifests with `screens.json` and the table above. A page in neither fails.
- **NAV-1** Every mockup can be reached and left. **Check (rule, F06):** a script follows the links on the mockups and the two tables above. Each screen in `screens.json` has a way in and a way out, and both say the same.
- **NAV-2** The web app goes where the table says. **Check (e2e, I05):** walk every row with the pointer and with the keyboard, then go back.
- **NAV-3** The phone app goes where the table says. **Check (phone, I04):** walk every row on iPhone and Android, then go back. Rows for later gates show the viewer or aren't there.
- **KIT-1** The web and phone parts are the same set, with the same names, sizes and states. **Check (contract, F08):** `design/parts.json` is the list. Each part has every state in it, on each side named in `on`. Where a part is only on one side, `instead` says what the other side has.
- **A11-1** Everything works with only a keyboard. **Check (a11y, H10):** reach and use every control on each screen, with a visible focus, in a sensible order.
- **A11-2** A screen reader says what matters, and new answers and cards are announced once. **Check (a11y, H10):** axe finds 0 faults on all screens, and 12 recorded VoiceOver and TalkBack walks match.
- **A11-3** Color never carries meaning alone. **Check (a11y, F07):** in grey, each state still has its word, sign or shape.
- **A11-4** Every text pair keeps 4.5 to 1, large text 3 to 1. **Check (a11y, F05):** worked out from the tokens in CI.
- **A11-5** Every part in the kit works by keyboard, has a name for a screen reader, and passes axe. **Check (a11y, F07):** every story of every part, in both themes. The phone's kit in F08 runs the same list.
- **I18-1** Every word on a screen comes from `packages/i18n` (i18next), in everyday words. **Check (rule, F10):** no text in components, and a list of words that may never show ("actor", "sandbox", "token", "tier", "LLM").
- **I18-2** English and Hindi from the first release, and right-to-left works. **Check (visual, H10):** 10 screens in Hindi and in a made-up right-to-left language.
- **I18-3** The language is picked in Settings, and comes from the browser at first. **Check (e2e, B07):** change it on `Settings`: every word on the open page changes at once, and dates, lakhs and the clock follow. The next notice and mail are in it too.
- **I18-4** A sentence is one entry with places for names and numbers, never glued together. Each count has every plural form its language needs, and each date, hour, amount and list goes through `Intl`. **Check (rule, F10):** a script finds joined words, a count without its forms, a date or a number formatted outside `packages/i18n`, and a key that one language has and another lacks.
- **I18-5** Our own code never writes a sentence for a screen. It sends an entry and its values (`Line` in `ids.ts`), and errors come as a code. That covers the activity log, notices in the app, steps, yes cards and the words under a helper. What a model writes unasked comes in the person's language. **Check (contract, F10):** each error code, log line and `Line` of our own in both languages, read by two people with different languages from the same row.
- **I18-6** Longer words fit. **Check (visual, F06):** each built page is also drawn in a made-up language that's 40% longer and has tall letters: nothing is cut, nothing lies on something else, and no button breaks into two lines.
- **I18-7** A new language is a line in `LANGUAGES` and a word file in each package. **Check (contract, F10):** add a third one in the test: no component, table or command changes, and a word it lacks comes in English.
- **I18-8** Hindi looks right. **Check (rule, F05):** for Indian scripts the tokens give no tight letter spacing and a line height of at least 1.5, and the font has the same four weights as Geist.
- **I18-9** Names, addresses, code and other people's words stay as they were written, and each is marked with its own language for the screen reader. Hindi says "aap", and never guesses whether someone is a man or a woman. **Check (a11y, B02):** on `MainHindi`, each run of Latin letters has its `lang`, and a list of forms that give a gender finds none about the person or Wiglaf.
- **I18-10** Nothing on a page is tied to left or right. **Check (rule, F07):** only start and end in styles, and arrows that turn around with the direction.
- **SHL-1** The web app's first load is under 250 KB zipped and shows Today in under 1.5 seconds on a mid-range laptop. **Check (load, W01):** measured in CI.
- **SHL-2** The web app installs as an app and gets notices. **Check (e2e, W01):** Chrome, Edge, and Safari on a phone.
- **SHL-3** The folded left bar holds the same things at the same height as the open one. **Check (visual, W01):** open and close it: no sign moves more than 1 px up or down.
- **CLI-1** Offline, what was there can be read and messages wait in order. **Check (e2e, W02):** 10 minutes of flight mode during an answer. The page says from when it is, and buttons that need a connection say so.
- **CLI-2** Signing out removes everything from the device. **Check (security, W02):** look in storage, caches and the phone's database.
- **CLI-3** Approvals, sharing, deleting and paying are never shown as done before the server says so. **Check (e2e, W02):** with a 5-second delay.
- **MOB-1** The phone app starts in under 2 seconds and moves at 60 frames. **Check (load, M01):** on a mid-range Android phone.
- **MOB-2** A yes needs the whole card, fetched fresh, on an unlocked phone. **Check (security, M02):** an old notice can't approve an edited card.
- **MOB-3** One live activity for each task you follow, and it ends with the task. **Check (phone, M02):** on iPhone and Android.
- **MOB-4** Sharing a file or link from another app makes a message or a task. **Check (phone, M02):** picture, PDF, link and text.
- **MOB-5** Everything that's pressed is at least 44 by 44, and nothing but the home line is in the lowest 34. **Check (phone, M01):** a script reads each control of every open page, with and without the keyboard, upright and on its side.
- **MOB-6** Android's back goes one step: keyboard, sheet, page. **Check (phone, M01):** from five places, until Today closes the app.
- **MOB-7** A file whose kind has no phone page opens to look at, and can be changed by saying so. **Check (phone, P11):** a whiteboard, a dashboard, a design, a film and a workflow.
- **MOB-8** The menu reaches everything the left bar has. **Check (phone, P13):** each item of the web's bar, for an owner and a guest.
- **MOB-9** Search, limits, people and the log work on the phone with the same rights as on the web. **Check (phone, P10):** as an owner, a member and a guest.
- **STO-1** The app meets the stores' rules. **Check (rule, M02):** a list with the screen for each: Apple beside Google at sign-in, delete my account, report an answer, whose models read your words and your yes to that, and no word about buying.
- **EXT-1** The extension sees only the tab the person lends, with a visible frame, until they take it back. **Check (security, A06):** 30 other tabs, and none is readable.
- **EXT-2** It masks passwords, cards and codes before anything leaves the browser. **Check (security, A06):** the same 30 forms as BRW-2.
- **HLP-3** Every screen has a help page that says what it does, in the same words the screen uses. **Check (rule, L02):** a script matches pages to `design/screens.json` and words to `packages/i18n`.
- **HLP-4** Help in the menu opens the page for this screen, asks Wiglaf, or writes to a person at Wiglaf. **Check (e2e, L02):** from ten screens. What's sent is shown first, and the number of the request goes along only when it's ticked.
- **LND-1** The website says what Wiglaf is, costs and keeps, and loads in under 1 second. **Check (load, L01):** largest picture under 1 second on 4G, and no claim without a source in `docs/claims.md`.
- **LND-2** Its prices are the real ones. **Check (rule, L01):** every price and limit on the page is read from `plans.json`.
- **LGL-1** Privacy, terms and security each have a page on the same domain as the website, before anyone connects a mailbox. **Check (rule, L03):** the list of companies that get data equals the providers in the settings, each text has a version and a date, and sign-in, sign-up and the website link to them.

## 14.4 Screens that form around you

People say what they need, and the screen becomes that. So Today isn't one page. It's made for the person, the minute and the device. Two people at the same minute see two different screens: `LiveCall` and `LiveDev`. The phone shows four more moments: on the way somewhere, something broke, an answer to a question, the end of the day.

```mermaid
flowchart LR
  A["Something happens: you open it, an event is near, something broke"] --> M["Moment: who, when, where, what waits. Worked out by code"]
  M --> R{"Does a recipe fit?"}
  R -- yes --> S["Screen, no model, under 100 ms"]
  R -- no --> T["Plain Today"]
  Q["You say something"] --> L["Small model picks parts and fills them"]
  L --> P["Checked, part by part, as it arrives"]
  P --> S
  S --> D["Drawn with packages/parts, and data read live as this person"]
  D -- "you say: only the late ones" --> L
```

**Opening Today** is a recipe, or plain Today. A model makes a screen only when the person says something. So opening the app never costs anything.

**Who answers `/`:** the `live-screens` block. With a moment that fits, it draws a live screen. Otherwise, and whenever live screens are turned off, it draws the `today` block's page, which stays at `/today` too. It gets that page from the product's list of blocks, so neither block imports the other.

**What moves and what never does.** People rejected menus that rearranged themselves, because they could no longer find things. So:

| Never moves | Forms |
| --- | --- |
| The left bar or the tabs, the box you write in, "Why this?", your circle, and the card that asks for your yes | The title, up to 7 parts, up to 3 things to say next |

The yes card is always first: at the top of the right column on the web, and the first part on the phone. With nothing waiting, its place isn't there. On the phone "Why this?" is a word at the left of the row above the box.

**Three ways to make a screen, cheapest first:**

1. **Recipe.** `packages/screen-maker/recipes/`, one file for each kind of moment: a call is near, arriving somewhere, something broke, something's ready, the day is over. Code picks the parts. It's instant and free.
2. **Small model.** When the person asked for something or changed something. It gets the catalogue (about 1,100 tokens), the moment, and the shape of the data, never more private text than it needs. It writes about 200 to 400 tokens of OpenUI Lang.
3. **Your page.** "Keep it" gives a screen an address and a row in Library, under Pages. Its data stays live, and opening it never asks a model.

**An answer in words** isn't a screen. It opens the chat beside it (section 14.2).

**A model picks parts. It never draws, counts or acts.** `contracts/protocol/screen.ts` has the parts. Numbers, names and dates come from queries that run as the person. A button can say something, open something, call someone, or run a command through the gate in section 6.3. On a row of a list, the button takes its values from that row. Anything that isn't in the catalogue is left out, and the rest still shows. This was tried with OpenUI's own parser: a part that doesn't exist, a missing field, a wrong value and half an answer each left the other parts standing.

**What a person picks or ticks** on a live screen ("80", "Buffet", "rain plan: under the roof") is kept with that screen, and Wiglaf reads it with the next thing they say. **"Call"** opens the phone's own dialler with the number. Wiglaf itself never dials.

**Where you are.** The phone asks for it the first time it helps, such as on the way to a visit. It works out the minutes itself, and only the minutes leave the phone. The map is drawn by the phone's own map kit. "Why this?" names it, and Privacy turns it off.

**Free drawing** (a game, an odd picture, a page of your own) isn't a live screen. It's an app, in a locked frame on its own address (section 9).

`yes` and `working` are empty places in `packages/parts`. The app fills them with the real card from the approvals block and the real crew from the helpers block.

**How it's checked, when no picture can match:** the parts are checked as pictures, like everything else. The live screens on the mockups are checked from recorded answers (`recorded` in `screens.json`, made by F16). And each screen that forms, recorded or random, goes through one checker, `packages/screen-maker/check`, which also runs in the app before a part is shown.

- **GEN-1** Only parts from the catalogue are drawn, and a faulty part never takes the others with it. **Check (contract, K31):** 300 recorded answers with a planted fault each.
- **GEN-2** A model can't make or dress up a card that asks for a yes. **Check (security, K31):** 100 tries, by prompt and by text inside mails: the `yes` part takes an id and nothing else, and only real waiting ones are drawn.
- **GEN-3** A button on a live screen goes through the same gate as everything else. **Check (security, K31):** every command in the registry, from a live screen, without a yes.
- **GEN-4** Every number, name and date comes from data the person may see. **Check (contract, K31):** 300 answers with a planted wrong number in a title or a note: the sentence is left out.
- **GEN-5** Text inside mails and files can't change the screen. **Check (security, K31):** 50 of the attacks made for POL-6, in the data a screen reads.
- **GEN-6** Today shows what it last knew in under 1 second. A recipe is ready in under 100 ms. With a model, the first part shows within 1.5 seconds and all of it within 3, for 95 of 100. **Check (load, B32):** on a mid-range phone on 4G, with a fake model at real speed.
- **GEN-7** If it can't be made, plain Today is there, with no error in the way. **Check (crash, B32):** the model is slow, down, over its limit, and wrong.
- **GEN-8** Nothing moves while it's in use. A new screen is offered as a line to press. **Check (e2e, B32):** 200 changes while typing, scrolling and reading: no part moves, and focus stays.
- **GEN-9** The fixed things are in the same place on every live screen. **Check (visual, B32):** 200 random screens, same boxes to the pixel for the left bar, the box, "Why this?" and the yes card.
- **GEN-10** "Why this?" lists exactly what was read, and what wasn't. **Check (contract, K31):** the list equals the queries that ran, and the place when it was used.
- **GEN-11** A sentence changes what it's about, and nothing else. Undo goes back. **Check (contract, K31):** 60 sentences on 10 screens, and the other parts keep their ids.
- **GEN-12** Every screen that forms is fit to use: at most 7 parts, one coral button, each waiting yes within one press, no sideways scroll, no cut text. **Check (visual, K32):** 500 random screens from the catalogue, at 320, 390, 768 and 1440 px, in both themes, at 200% text, with axe.
- **GEN-13** The web and the phone draw the same screen from the same answer. **Check (contract, K35):** each part, and each recorded screen.
- **GEN-14** Fewer presses. **Check (e2e, Q04):** 20 everyday jobs, such as answering a caterer or finding who hasn't paid, each take one sentence or at most 2 presses.
- **GEN-15** It learns a habit only from the person's own press or words, and shows it in Settings. **Check (security, K31):** "always", "never", "only when asked", and nothing learned from watching.
- **GEN-16** It's good. **Check (eval, H09):** 100 moments with the real model: 95 are right the first time by the checker, and a second model finds the most important thing first in 90.
- **GEN-17** It's cheap: under 3,500 tokens in and 500 out, and no model at all for opening Today, a recipe or a kept page. **Check (contract, K31):** counted over a fake month.
- **GEN-18** It can be turned off, for a person or a workspace, and plain Today takes its place. **Check (e2e, B32):** both switches.
- **GEN-19** A kept page can be found again and costs nothing to open. **Check (e2e, B32):** keep one, sign out and in, find it in Library's list and in search, open it with 0 model calls, and stop keeping it.
- **GEN-20** What was picked or ticked is kept and understood. **Check (contract, K31):** pick and tick on 10 screens, reload, then say "send him my answers": the draft has exactly those.
- **GEN-21** "Call" opens the phone's dialler, and only for a number the person may see. **Check (security, K32):** with a number, without one, and with one hidden from this person. No model ever gets the number.
- **PLC-1** Where you are stays on the phone. **Check (security, P09):** record everything that leaves during a ride: only minutes, and only from an hour before the event until arriving. Said no to, or off in Privacy, and the address stands there without minutes.
- **AGU-1** An AG-UI client can start a turn, watch it, and answer a question, with the same gate and the same limits. **Check (contract, K33):** the standard's own client (`@ag-ui/client`) against our door.
- **AGU-2** A screen that comes in as A2UI is drawn with our parts, and what we don't have is left out. **Check (contract, K33):** the examples from A2UI's own specification.

## 14.5 How things move

Every movement is drawn, like every screen. `design/motion/index.html` plays all of them in a browser, slowly if you like, in both themes and with less motion. `design/motion.json` has their numbers: what moves, from where to where, when it starts, how long, on which curve. `design/motion/strips/` shows each at its most telling moments. `build/MOTIONS.md` lists them with who builds which.

**What movement is for here.** It shows where something came from, where it went, or that work is going on. Nothing moves to please.

1. **You never lose what you pressed.** A live window grows into its task, and its picture travels along. Going back is the same way, and quicker.
2. **Quick, and always the same.** There are seven lengths (`times` in the file), and nothing under 400 ms has another: 60 ms to press down, 90 to leave, 120 to change in place, 150 to spring back, 180 for a page or a small window, 220 for a panel, 320 for a sheet or a window that grows. Longer is only what shows real work (an answer coming in, a chart drawn for the first time), a tint that fades, the phone's own way to a page, and the first view of the website.
3. **One thing leads.** The rest fades. Parts of a group come 30 to 40 ms apart, and a page is whole within half a second.
4. **Nobody waits for it.** A press counts while something still moves. What's interrupted turns round from where it is.
5. **What you read or type stands still.** News changes in place. A tint shows what's new for a second.
6. **Only working things go round and round:** a figure at work, the bars while you talk, the shapes while something loads, the ring in a busy button. They stop when the work stops, and when nobody can see them.
7. **No hurry, no show.** The card that asks for your yes comes once and stands still. Nothing shakes, flashes, bounces or throws confetti.
8. **On the phone the finger leads.** Sheets, pages and pictures stick to it, and leave with the speed it had. `finger` in the file says how far and how fast is enough. Going to a page is the system's own movement.

**With less motion** (the setting of the computer or the phone) everything is simply there. Faces keep their look and stand still. Nothing is lost, because each movement only repeats what a word or a sign says too.

**How to build it.** `packages/tokens` turns `motion.json` into names, such as `motion.windowOpens`, for the web and the phone. Nobody writes a time or a curve anywhere else. On the web: CSS for what happens under the pointer, and Motion (`motion` in `stack.json`) for what comes, goes or travels, with `layoutId` for a window that becomes a page. On the phone: Reanimated, the system's own stack for pages, and True Sheet. Each frame changes only place, scale, see-through and color. Where `motion.json` names a width or a height, the library gets there by scaling. A part that moves carries `data-move` with its name from the file, and `testID` on the phone.

`W01` and `M01` make the ways from page to page with two sample pages. `I02` and `I04` prove them on the real ones.

- **MOV-1** Every time and curve in the app comes from `design/motion.json` or `tokens.json`. **Check (rule, F05):** a search through all code for a duration, a delay or a curve of its own, with 12 planted ones in CSS, in Motion and in Reanimated.
- **MOV-2** The web's movement check can tell right from wrong. **Check (visual, F06):** it holds the clock at each moment of `shots` and asks `design/motion/play.mjs` what should be seen. A part may be 2 px and 5% of see-through away. Planted: one that's 40% slower, one from the wrong side, one that jumps at the end, one that starts late, and each fails.
- **MOV-3** So can the phone's. **Check (visual, F18):** the same file and the same four faults, with the clock of Reanimated moved by hand, within 3 points.
- **MOV-4** With less motion, nothing moves on the web. **Check (a11y, F07):** every part of the kit, through all its states: no animation runs, and the last state is there at the next frame.
- **MOV-5** With less motion, nothing moves on the phone. **Check (a11y, F08):** the same, with the system's setting on.
- **MOV-6** A press during a movement counts, and a movement can be turned round. **Check (e2e, I02):** open and close each page, panel and window at 50 ms apart, 20 times, and press a button in the middle of each change: every press arrives once, and nothing is left half open.
- **MOV-7** It stays smooth, and nothing is laid out again while it moves. **Check (load, W01):** each page change on a computer slowed 4 times: 95 of 100 frames within 16.7 ms, none over 50, and only transform, opacity and colors change from frame to frame. On the phone MOB-1 measures it.
- **MOV-8** What nobody sees doesn't move. **Check (load, B02):** Today with four windows at work, scrolled away, covered and in a tab at the back: no animation runs, and it uses under 1% of one core.
- **MOV-9** Only the four working things repeat, and nothing flashes. **Check (rule, F21):** every state of every part for 10 seconds: no other animation is endless, and no area gets lighter and darker more than 3 times in a second.
- **MOV-10** No news is only a movement. **Check (a11y, B03):** a card that comes, a yes that's sent, a step that's done and a lost connection are each said once to a screen reader, in words that are also on the screen.
- **MOV-11** A sheet, a page and a picture stay on the finger, and leave with its speed. **Check (phone, M01):** slow and quick pulls, let go at a fifth and at a half of the way, and turned round in the middle: never more than 1 frame behind.

# 15. Running it

**To start:** one server with 8 GB of memory runs the gateway, actors, quick tools, Rivet, Postgres, Bifrost and Caddy from `deploy/single/compose.yaml`. The sites worker and files are at Cloudflare. That's about $50 a month before models, and good for the first few hundred people.

**Before strangers sign up:** three machines, Postgres with a standby, backups that were put back once, and the four engine tests again on that setup.

**Backups.** Each night a copy of Postgres, of the actors' bucket and of the new files goes into a store at another provider that keeps old versions, because R2 keeps none. What was deleted is gone from there too after 30 days. Rivet's own disk holds the newest writes, so it's copied too. Putting agents back into an empty cluster is new ground for Rivet, so H06 tries it on the real images as soon as I02 is in, and it runs from the first real person on. The vault's master key is kept offline by the owner. Without it every saved sign-in is lost.

**Watching it.** Traces and numbers go to one hosted service (`OTLP_ENDPOINT`), and never hold message text. A check from outside asks every minute if it's alive, since a dead server can't ring. `status.<domain>` stands somewhere else.

- **OPS-1** `pnpm dev` starts everything on a laptop with fakes and no keys, in under 2 minutes. **Check (e2e, F12):** on a clean machine.
- **OPS-2** The compose file is valid, and each service has a health check, a memory limit and a fixed version. **Check (rule, F12):** `docker compose config` passes, all are healthy within 90 seconds, and the limits add up to less than the server has.
- **OPS-3** A new version goes out with no lost message and no lost turn. **Check (crash, H05):** 20 deploys during 200 chats.
- **OPS-4** Any one machine can die. **Check (crash, H05):** each of three in turn. Chats carry on within 30 seconds.
- **OPS-5** A backup comes back. **Check (crash, H06):** last night's copy, on an empty machine, with the real images, in under 30 minutes, with the log's chain intact and the last words of 20 chats there.
- **OPS-6** Each request can be followed from the press to the model and back. **Check (contract, F11):** one trace across four small sample services, with no message text in it. Q01 looks at the real one.
- **OPS-7** Someone is told when it matters: strays running, unclear acts over 1%, sign-ins failing, no model left, the log's check failing, money at 80% of the house's day, a disk 80% full, a late backup, work waiting over a minute, mail that bounces. **Check (contract, F11):** each alarm is made to fire, once.
- **OPS-8** No secret in the repo, in an image or in a log. **Check (security, F01):** gitleaks over the whole history, and a planted key is found. Images are read again when they're built.
- **OPS-9** The gateway and the actors start, say they're healthy only when they can reach what they need, and stop without losing a step. **Check (contract, F15):** each need taken away in turn, then 20 stops in the middle of work. The migrations run once, as the owner, and make the sign-in `app_web`, which can take the three roles of section 4 and can do nothing without one.
- **OPS-10** If the whole server is gone, someone hears of it within 3 minutes, and people can read why. **Check (contract, F11):** stop a sample server: the check from outside rings, and the status page, which runs elsewhere, says so.
- **KIT-2** Every port has a fake that passes the same suite as the real thing. **Check (contract, F04):** a script lists the ports in `ports.ts`, `compute.ts`, `models.ts` and `services.ts`, and finds a fake and a suite for each.
- **KIT-3** The Lantern Events workspace is the same, byte for byte, each time it's made. **Check (unit, F16):** made twice, compared, with the clock at Tuesday, January 5, 2027, 9:10 AM in Kolkata, and again at each time in `screens.json`.
- **KIT-4** TypeScript and Rust agree on the shared shapes and on signatures. **Check (contract, F13):** 500 messages written by one and read by the other, both ways.
- **KIT-5** The shared suites are complete and can fail. **Check (contract, F17):** each case in `contracts/suites.md` has one test, the fake passes all, and 30 broken fakes are each caught by the case that names their fault.
- **KIT-6** Nothing on a mockup is made up. **Check (rule, F16):** a script finds every name, amount, date and time on the mockups in `design/story.json`, and reports each word that no field of the contracts can hold.
- **KIT-7** The recorded answers are real ones. **Check (contract, F16):** each file named under `recorded` passes the checker in `contracts/protocol/screen.ts` and draws with data from the workspace alone.
- **QTA-1** Shared limits of a provider hold across all customers. **Check (load, K16):** 500 calls at once against 60 a minute. 60 go, the rest wait or move on, and none is lost.
- **LOD-1** 1,000 people at once on the starter server: messages start answering in under 1.5 seconds, not counting the model. **Check (load, H02):** the slowest 5 in 100.
- **LOD-2** One customer can't slow another. **Check (load, H02):** one sends 100 jobs, and another's message waits under 2 seconds more.
- **LOD-3** 10,000 sleeping agents cost nothing but disk. **Check (cost, H02):** memory and processor use stay flat.
- **CST-1** A light user costs under $1 a month. **Check (cost, H07):** a recorded month of 300 messages, 2 hours of computer, one of them watched, and 30 minutes of browser, priced from the ledger.
- **CST-2** The bill can't run away. **Check (cost, H07):** a helper that loops, a workflow that triggers itself, and a flood of webhooks each stop at their limit.
- **SEC-1** Nothing known and serious is open. **Check (security, H01):** OWASP ASVS level 2 list, dependency and image scans, and a second agent that attacks a running copy for 2 hours.
- **SEC-2** Every route, event and export is tried across customers. **Check (security, H01):** made from the OpenAPI file, the commands and the wire types, so a new one is tried by itself.
- **LIV-2** With real keys, the main path works. **Check (live, H08):** sign in, connect, ask, yes, send to a test address, start a Zeish computer and watch its screen from a phone, a browser, a file, a notice.
- **EVL-1** The real open-weight model does the work. **Check (eval, K18):** 50 tasks, 3 runs each, at least 48 done right in the middle run. This is the first job once a model key exists.
- **EVL-2** A change that makes the AI worse is caught. **Check (eval, H09):** the same 50 run each night, and a drop of 3 or more blocks the release.

## 15.1 Settings

`deploy/.env.example` lists every setting with what it's for. Each service gets only the settings it uses. `APP_DOMAIN` and `SITES_DOMAIN` must be two different registered domains, so people's apps never share a cookie with Wiglaf. Ask for a place on the Public Suffix List for the second one once thousands of people use it, since smaller ones are turned down. Until then section 9 says how apps are kept apart.

## 15.2 Keeping it clean

Free computers and public pages draw people who cheat. So there's a **staff desk** (`apps/desk`), with its own sign-in, open only from the company's own network. Staff find a workspace, see its plan, limits and errors, stop it and start it again, take down a page or a tool, read a tool before it's offered to all, answer reports and give credit. They never see content. Each look and each press stands in the customer's own log.

- **ABU-1** Every public app has a small "Report" link, and an app that was taken down is gone within a minute. **Check (security, A04):** from every region, with and without the browser's own store.
- **ABU-2** A public page that asks for a password or a card number isn't put online. **Check (security, A04):** 40 copies of sign-in and bank pages, drawn in five ways, and 40 honest forms: at least 38 stopped, and at most 2 honest ones.
- **ABU-3** Many sign-ups from one place get no free computer time. **Check (cost, H07):** 200 from one network in an hour. An office of 30 behind one address still works.
- **ABU-4** The desk shows no content, and the customer can see who looked. **Check (security, O01):** marked words in every chat, file and mail of a workspace: none is in any answer of the desk. Each of its acts is in the log.
- **ABU-5** Stop, take down and give back work within a minute, and say why. **Check (e2e, O01):** a workspace, a page and a tool. The owner sees the reason and how to answer.
- **ABU-6** A report from a person reaches the desk and gets an answer. **Check (e2e, O01):** an answer, a page and a tool, each with only what the person agreed to send.

# 16. How everything is checked

```mermaid
flowchart LR
  R["A rule in this file"] --> T["A test, written first by another agent"]
  T --> C["Code"]
  C --> G["pnpm gate"]
  G --> V["A third agent tries to break it"]
  V --> M["Merged"]
  M --> S["Score"]
  G -- fails --> C
  V -- fault --> C
```

Every rule in this document has an id and its own check. `build/tests.json` is made from them, and `node build/validate.mjs` fails if a rule has no test, a test has no packet, a screen has no picture check, or a part or a movement has no builder. So nothing in the spec can be forgotten.

**First alone, then joined.** A packet proves its rules with fakes around it. The wiring packets I01 to I05 then join the real pieces of their gate (section 3.3), and run every test of that gate's packets again with `FAKES=off`. Only what's outside stays a fake: models, mail, Zeish, payment. What holds only for the whole product has rules of its own, in the packets Q01 to Q05 and H01 to H10.

## 16.1 The gate

It's `pnpm gate <job>`, and each kind of job has its own. The first failure stops it. `pnpm gen` runs first, in the gate's own copy.

| Job | Green when |
| --- | --- |
| `<id>-tests` | It touches only `tests/packets/<id>/`. Everything type-checks against the first `index.ts` of each package, which F02 wrote. Each rule and suite of the packet has its test. Every test runs and **fails**, with "not built: `<id>`" or a failed expectation, and not because the test is broken. A rule that's already true, such as one about `contracts/`, may pass when the test says why |
| `<id>-build` | The seven steps below |
| `<id>-check` | Same as build, with the checker's new tests and `LOOK.md` in `tests/packets/<id>/found/`. If one of those tests fails, it's merged all the same, and the packet opens again for a builder (`node build/ledger.mjs reopen <id>`) |

1. Types, lint, format. Rust: clippy and fmt
2. Layers, sizes, copied code, unused code, licences, secrets, and the commits: who made them and what they say (`build/commits.mjs range`)
3. The packet touched only its own folders and nothing under `tests/`. It may add a line from `stack.json` to the `package.json` its folder is in. Its own unit tests, inside its package, are wanted
4. Unit and contract tests of its packages, and of everything that imports them
5. The tests in `tests/packets/<id>/`, written by someone else. Those that need a real model or a real account run on recorded answers, and count as waiting until a key exists
6. Pictures, for a packet with screens, and movements, for one that has any
7. Breaking it on purpose: at least 70% of planted faults in `domain/` are caught (Stryker). Not for Rust

Some packets differ. One that has only pictures skips `-tests`, because the mockups are its tests. The gate stories (Q), the hard checks (H) and K18 make tests, so they have two jobs: build and check.

CI runs a packet's tests on `main` only once its `-build` is merged.

- **GAT-1** The gate refuses what a job may not do. **Check (rule, F19):** 20 planted branches: a builder who changes a test, a file of another packet, a mockup or a limit, a test that passes too early, a screen without its picture, and a new package. Each is refused with the reason, and 5 honest ones pass.
- **GAT-2** The merge bot never leaves `main` broken. **Check (contract, F19):** two green branches that only fail together, at the same moment, and a group of eight with one bad one: the bad one is found and the rest go in.
- **GAT-3** Only CI can say that a test passed. **Check (security, F19):** a line with no signature, one from another commit, one that was changed, and a branch whose test looks for the signing key.
- **GAT-4** No commit on any branch names an AI as author or co-author, and no pull request does. **Check (rule, F19):** 36 planted faults go through the hook, the gate and the bot: `Co-authored-by` in any spelling, "Generated with", a session link, and Claude, Codex, Copilot, Cursor, Devin or a nameless agent as author or committer. Each is refused with the reason. 21 honest ones pass, and the history of `main` has none.

## 16.2 Where a test lies, and what runs it

One file for one rule, named after its id, in `tests/packets/<id>/`. The kind in the rule says what runs it.

| Kind | File | Runs with |
| --- | --- | --- |
| unit, contract, crash, cost, security, rule | `<RULE>.test.ts` | Vitest, with Testcontainers where it needs a database |
| sql | `<RULE>.sql`, started by a `.test.ts` beside it | Postgres 18 in a container, or SQLite |
| e2e, visual, a11y | `<RULE>.spec.ts` | Playwright, in the one browser image with our fonts |
| load | `<RULE>.test.ts` or `.spec.ts` | The same two, on the one machine kept for it |
| phone | `<RULE>.flow.yaml` | Maestro, in an emulator |
| eval | `<RULE>.test.ts` | Recorded answers in the gate, the real model once there's a key |
| live | `<RULE>.test.ts` | Real accounts, only from H08 |
| Any rule of a Rust packet | `tests/<rule_id>.rs` in `tests/packets/<id>/Cargo.toml` | `cargo test`, in the same workspace as `crates/` |

A rule of another kind may use another runner when it can't be proven otherwise, such as a security rule in a real browser. The ending of the file says which. `pnpm gate` writes one line for each test, `{ id, status }`, and CI signs them in a job of its own that runs none of the branch's code.

The shared suites have their cases in `contracts/suites.md`: blocks, computers, browsers, chat apps, connectors. F17 writes them once, and each driver, adapter and block runs them in its own packet.

## 16.3 The picture checks

**On the web.** The mockup's HTML and the app's page open in the same browser, at the same size, with the same fonts. `design/screens.json` sets the person (`as`), the time (`at`), the state and the recorded answer. Movement is off. A block's page doesn't wait for the app around it: F06 takes the left bar from the mockup itself and puts the page in that frame. W01 is then compared with the real bar in place. Places that other blocks fill show the recorded item (section 10). Search lies over a page, and takes that page from Main's mockup. Sheets is a page of the kit that shows all the small windows side by side. In the app each one opens over the page it belongs to, and there the same rule holds.

**On the phone.** A React Native page doesn't open in a browser. So F18 has a small host app in an Android emulator of 390 by 844, which mounts one page with the fake client. `testID` stands for `data-part`. Everything marked `data-part="system"` is left out: the top line, the home line, the keyboard, the lock screen. On PhoneLock only our live activity and the words of the notice are compared. iPhones are looked at by VIS-5 and the walks of A11-2.

| | Web | Phone |
| --- | --- | --- |
| Different pixels | At most 1.5% | At most 5%, because phones draw text themselves |
| Each named box | Same place and size within 4 px, same color, corner, line and letters | Within 8 px |
| Each word and icon | Same place within 4 px, same color, size and weight | Within 8 px |
| Text | The same words | The same words |

Boxes with the same name are matched in reading order. Words drawn inside pictures don't count. A screen that fails goes back with the picture of the difference. Nobody may change a mockup or a limit to pass.

**Parts.** Each part of the kit is compared with its drawing, state by state: `PART-<name>-<web or phone>` opens the part's own page with every state beside its name, and measures each box marked `data-state` as above, within 2 px. So a page that's made from the parts is right before anyone looks at it.

**Movements.** Each movement of `design/motion.json` is checked at its `shots`, with the clock held still there. `MOVE-<id>-<packet>` passes when each part with a `data-move` is where `design/motion/play.mjs` says it should be at that moment, in both themes: within 2 px on the web and 3 points on the phone, and within 5% of see-through. Where the last moment is a whole screen, its picture check looks at that. The hand and the finger in the demos aren't part of the app.

## 16.4 The second look

The checker reads the packet with fresh eyes and tries to break it: odd input, two at once, a crash in the middle, another customer, a slow network, the keyboard only. `found/LOOK.md` names at least 8 things that were tried, a line each, with the command that does it. Each fault found becomes a test. `LOOK-<id>` passes when that file is there and every test in `found/` passes.

## 16.5 The score

`node build/progress.mjs` reads only results that CI signed for a commit on main. It gives a number for each packet, block, screen and gate, and for the whole, and writes `build/PROGRESS.md`. An agent's own word counts for nothing. A result gets old when a file of that packet changes, not when a packet inside its folder does.

| Counts for | Points |
| --- | --- |
| The rule checks in this document | 50% |
| Pictures of all screens | 14% |
| Parts of the kit, in every state | 4% |
| Movements | 6% |
| Shared suites, one for each block, driver and adapter | 16% |
| Checked by a second agent | 10% |

## 16.6 The five gates

Each gate is a person's story, run from start to end on the joined pieces, in a real browser.

- **GTE-1** Sign up, agree to the terms, connect nothing, ask three things, watch a helper work, say yes to one act, lose the connection, come back, sign out. **Check (e2e, Q01):** `tests/e2e/g1`, 20 runs in a row without one failure.
- **GTE-2** A week with the assistant: briefs at 7:30, a mail that needs a yes at noon, an edit, a yes from Telegram, words spoken into the box, a channel for one subject, a sign-in that stops working, a quiet night. **Check (e2e, Q02):** `tests/e2e/g2`, on a fake clock.
- **GTE-3** Make the venue document, the budget sheet and the sign-up app, and put the app online. Fix a bug while watching the computer's screen, look back along its time line, take control to try the form, hand back, and open a pull request. Take control of a browser for a sign-in. **Check (e2e, Q03):** `tests/e2e/g3`.
- **GTE-4** Meera, Dev and Lina in one channel, on two phones and a desktop, with a customer list and an 8-hour job in the background. Lina asks for something that needs her mailbox. An outsider can't tell any of it exists. **Check (e2e, Q04):** `tests/e2e/g4`.
- **GTE-5** A company of 50 joins with its own sign-in, sets its rules, installs a plugin, runs a workflow, and one person leaves. Every door closes within a minute. **Check (e2e, Q05):** `tests/e2e/g5`.

# 17. How the code is written

`AGENTS.md` and the skill `.claude/skills/writing-code` say how. In short: rules in the middle, the outside world behind ports, one file for each thing it can do, small parts that fit together, and a pattern only when its problem is there.

- **COD-10** Imports go inward and down only. **Check (rule, F01):** `build/rules/layers.cjs`, each of its rules with a planted fault.
- **COD-11** Functions up to 40 lines (150 for a component), files up to 300, 4 arguments, complexity 10. **Check (rule, F01):** Biome and clippy, and `tools/repo` for the lines of a Rust file, each with a planted fault. The given files in `packages/protocol/src` may be longer.
- **COD-12** Copied code stays under 2%. **Check (rule, F01):** jscpd.
- **COD-13** No unused files, exports or packages. **Check (rule, F01):** knip, and `cargo shear` for Rust. Only `packages/protocol` may hold what nobody uses yet.
- **COD-14** No `any`, no skipped test, no hidden error. **Check (rule, F01):** Biome, and a list of every `ignore` with its reason, which may only get shorter.
- **COD-15** The shared shapes change only by adding. **Check (rule, F02):** the JSON Schema of each release is compared with the last one. The server refuses a field it doesn't know, and a client ignores one.
- **COD-16** Prompts are versioned files, and a new version must do at least as well. **Check (eval, H09):** the 50 tasks, old against new.
- **COD-17** Every package has a front door, a README of under 40 lines, and a fake if it has a port. **Check (rule, F01):** a script looks.

# 18. What comes after

Each of these is a list of blocks, with at most one new block and one new worker.

| Next | Uses | New |
| --- | --- | --- |
| A product for work | Everything | Nothing |
| Bots that answer a company's visitors | Chat, Records, Connections | A door for people without an account |
| Sales or support desk | Records, Email, Chat | A template |
| A coding app, in the style of Codex or Claude Code | Code, Tasks, Computers | A terminal client |
| Live control, in the style of OpenAI's Skydive | `live` block and worker | Both |
| Agents for developers | The engine | `agents-api`: the request format of Claude's Managed Agents and OpenAI's, so existing code works |
| Work handed to someone else's agent (A2A) | The gate, as for any outside party | An adapter |
| Text messages (SMS) | The same adapter as other chat apps | A number, and its registration in each country |

- **NXT-1** Other people's agent code works by changing the address and the key. **Check (contract, N02):** the public examples of both formats run unchanged.
