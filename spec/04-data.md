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
