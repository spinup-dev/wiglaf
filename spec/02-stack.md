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
