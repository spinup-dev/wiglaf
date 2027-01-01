# What changed, and why

## From Gemini's version (v3.1)

Its shape stays: agents on Rivet with Pi Durable, Bifrost, Zeish behind a driver, a policy gate, a vault, blocks. These are the differences.

| Was | Is | Why |
| --- | --- | --- |
| Postgres 17, data in `/var/lib/postgresql/data` | Postgres 18.7, data one folder higher | You asked for 18. The old folder would leave the data outside the volume |
| A Go program on people's computers | Rust | You asked for it, and Tauri is Rust already, so there's one native language |
| `maximhq/bifrost:2.6.0` | `v2.10.0` | The tags start with `v`, so the old one can't be pulled |
| `RIVET__TELEMETRY__DISABLE`, `RIVET__S3__...`, no token | `RIVET__TELEMETRY__ENABLED=false`, `RIVET__OBJECT_STORAGE__PRIMARY__S3__...`, `RIVET__AUTH__ADMIN_TOKEN` | Rivet stops at a setting it doesn't know, and won't start without a token. From its own configuration page |
| `vaul` for sheets | Base UI, and True Sheet on the phone | No release for over a year |
| Names with `wimp` and the old domain in code and tables | Neutral names, and the brand in one package | The name can change again without touching code |
| A screen for every feature | Screens that form around the person and the moment, beside the fixed ones | You asked for it on January 1. Section 14.4 |
| 12 weeks, by one team | 181 pieces with few ties | So many agents can work side by side |
| A list of acceptance tests | 524 rules with a check each, 112 screens in two themes, 48 movements, and a score only CI can write | So progress is measured, not claimed |

## From building the workshop

On January 1 the plan became a real project, and the first jobs went from taken to merged by themselves. What that showed:

| Was | Is | Why |
| --- | --- | --- |
| A branch with work on it starts CI | `next.mjs done` and `wait`: only what's handed in is checked | Half-finished pushes would have cost most of the machine time |
| Movement times as each scene needed them | Seven lengths for all 48, as names | One rhythm, and nothing to guess |
| Parts described in words | 42 parts drawn in 355 states, and `build/look.mjs` prints any of them as the classes that build it | Agents copy, and don't measure pictures |
| Pictures compared as a whole | Each box, word and icon by itself, its place, color and letters, and each movement with the clock held | A whole picture hides a wrong button, and a slow machine shifts a movement |
| The checker's fault closes a packet for everyone behind it | It's being mended, and the others go on | One fault in F01 would have stopped all of them |
| A red `main` was blamed on whoever handed in next | The gate says it's `main`, and nobody goes back | It happened on the first day |
| A busy button drawn 88 wide | As wide as its words | Its own rule says that its width stays. The first real button showed it |
| Hindi lines at 1.2 to 1.4 in the drawings | At least 1.5 | The rule said so, and the drawings didn't |

## From the last review

Eight reviewers read everything, and one of them played the swarm for a day. What that changed:

| Was | Is | Why |
| --- | --- | --- |
| A coding helper's computer was one line in the spec | The live screen stands in the task, with "Take control". Its own pages have a time line to look back, the terminal and the files. On the phone too. Nothing in the left bar: a computer is only there because a task needs one | You asked for it, and then why it had a tab of its own |
| A task opened as a small panel | A task is a conversation of its own, with the live picture, the steps and the cost. "Up next" has ideas to start, what's planned, and what's yours | You showed Claude Duet's task page. The idea is taken, the page is our own |
| Channels, projects and topics side by side | One thing, a channel, with a switch: only me, or people I add | Others call it a project. One idea is easier to learn and to build |
| A screen's buttons had no written way to the server | One door for everything a person presses or reads, and one list of every command | 30 agents would each have made their own |
| No written doors between packages, and nobody who joins them | `contracts/protocol/services.ts`, and five packets (I01 to I05) that join the real pieces | They'd have been built to different shapes, and run on fakes for ever |
| English and Hindi, as a rule about words alone | Built in: our code sends entries and values, not sentences, longer words and plurals are checked on every page, and a new language is one line and its word files | You asked for a frontend that's made for it from the start |
| Commits signed the way each agent likes | No commit or pull request names an AI as author or co-author. Checked on the machine, before each commit, in the gate and by the merge bot | You asked for it. Without a check, 100 agents each add their own line |
| Movement in one line: three times and "windows grow" | 48 movements that can be played, each with its numbers, its pictures and a check | You asked for it. 30 agents would each have picked their own times |
| 62 screens | 112 screens in dark and light | The chat itself, signing up, memory, privacy, billing and more had none |
| No prices, no way to delete an account, no privacy page, nobody to stop abuse | Plans, deletion, the public pages, and a staff desk | Strangers, Google and the app stores need them |
| The old MCP package, two translation kits, a version that doesn't exist, licences that fail on the first day | Each version looked up again, with the licence and the known holes of what it brings along | `build/stack.json` says what was tried and what was only looked up |
| `main` protected with one secret | A GitHub App for the merge bot, a paid plan, and a signing job of its own | Without them it can't be protected in a private repo |
| The score fell when a neighbour changed a folder inside | A result gets old only when the packet's own files change | 100% could never have been reached |

## From your two coding guides

Taken: layers with rules in the middle, one folder for each thing it can do, ports and adapters, wrappers around every outside tool, registries by folder, AI as one more writer in a shared document, small handlers, prompts with versions, an idempotency key on everything that acts.

Left out, on purpose:

| Left out | Here instead | When to look again |
| --- | --- | --- |
| ConnectRPC and Protobuf | Zod is the one source, and makes the Rust types too | Several Rust services, or a native Swift app |
| NATS or Kafka | Events in each agent's own tables | When one server can't carry it |
| Redis | SQLite in the actor, next to the work | Not foreseen |
| Temporal or Restate | Pi Durable and Rivet already carry on after a crash. Four tests passed | If K18 fails |
| The agent's own loop and live writing in Rust | They stay in TypeScript, where Rivet and Pi Durable are | If measured to be too slow |
| A native Swift app | Expo, one code base for iPhone and Android | If a feature can't be done in it |
| A turn that stays open while it waits for a yes | The turn ends, and a yes starts a new one | Never: it blocks the chat, and can call the model twice |

## What you asked about and isn't in the first version

| Left out | Here instead | When to look again |
| --- | --- | --- |
| Text messages (SMS, and RCS) | Telegram, Slack, Discord, mail, iMessage, and the app's own notices | When people ask for it. Many countries, India among them, want each sender registered first. It fits the same adapter (section 18) |
| WhatsApp everywhere | WhatsApp only for numbers in the EEA, Italy, Brazil and Türkiye, and last in G5 | When Meta allows assistants in more countries |
| Work handed to someone else's agent (A2A) | AG-UI as the door in, and MCP both ways | When a real partner asks. Section 18 |
| Bots as products of their own | One assistant, and channels for a subject | Section 18. It needs a door for people without an account |
| WebAssembly as its own level of computer | gVisor for quick tools. The browser already runs DuckDB and esbuild in WebAssembly | If starting gVisor is measured to be too slow |
| CopilotKit's packages | Its open standard, AG-UI, tested with the standard's own client | If its size and its trouble with Zod 4 are solved |
| Buying in the phone app | The web sells, and the phone doesn't mention it | If many people have only a phone. Then it goes through the stores |
| A second translation kit (Lingui) | i18next on the server, the web and the phone | Not foreseen |
| Taking over your own Mac from afar | Watching it, and working in the folders and apps you allowed | When remote control has been tried safely on rented computers |

## Kits for screens that form, compared on January 1

| Kit | Found | Here |
| --- | --- | --- |
| **OpenUI** 1.4 | Web and phone from one catalogue, live data, a change of one part, Zod 4. 129 KB zipped | Used |
| **AG-UI** 1.0 (by CopilotKit) | The open standard between agents and apps | The door for other agents |
| **A2UI** 1.0 (by Google) | Stable since November. No renderer of its own for React Native | Read, when it comes in |
| **assistant-ui** generative UI | Turns cards into Slack and Teams messages | The chat uses assistant-ui already. Use its converters in the Slack adapter |
| **CopilotKit** 1.93 | Its hooks add 244 KB beside our chat kit, its catalogue fails with Zod 4 when a part holds others, and the phone version is called experimental | Its ideas and its standard, not its packages |
| **json-render** 0.24 | Web and phone, Zod 4, but no live data of its own | The spare, if OpenUI stops |

## What wasn't tried

Nothing here has run as a whole. Tried one by one: the database on Postgres 18.7, the types, the Rust crates, the web and server packages in a small sample, the catalogue in OpenUI's parser, the form of the compose file, the code rules with planted faults, the samples in the skill against the shared shapes, and the scripts that hand out work and keep score, with a remote and 12 agents at once. The movements were looked at picture by picture, 5 moments each in both themes, and their page was run through all its buttons without a browser. Only looked up: the packages that the last review added. Not tried: a real browser or phone with these screens, Zeish, a real model, the containers running, live pictures as video, the phone packages together.
