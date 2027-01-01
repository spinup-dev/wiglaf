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
