# F04, a second look

What was tried on the test kit. Each fault has a failing test beside this file, and the comment over it names the rule. What held is in `holds.test.ts`. Commands run from the repo root. `F=tests/packets/F04/found` stands for the folder.

## Faults: who may see and do what

Mend these first: with them, a later packet's test for another customer or a missing right passes falsely.

- Every role against every right, and another customer's agent: `pnpm exec vitest run $F/customers.test.ts -t "right|another workspace's agent"`. A member may manage people and see the bill, an owner may read someone's private chat, and a caller of one workspace gets into the agent of another, through `Access.require`, `ActorDoor.run` and `ActorDoor.send`.
- A person who was taken out, and a session that was ended: `pnpm exec vitest run $F/customers.test.ts -t "after"`. `shut()` and `end()` do nothing.
- A link to another customer's file: `pnpm exec vitest run $F/customers.test.ts -t "no link"`. `get()` refuses the key and `signedUrl()` makes a link for it.
- A message with no address, and one signature for two bodies: `pnpm exec vitest run $F/customers.test.ts -t "address|signature"`. The first goes to `chat-1`, whoever that is. The second passes, because the body is never read.

## Faults: a yes, money, the same key

- An act that needs a yes, an unknown command, one key with two inputs: `pnpm exec vitest run $F/yes-and-money.test.ts -t "command|same key"`. `mail.send` answers `done` with no card, in the command bus and in an agent's door, and so does a misspelled id.
- One yes used twice, or too late: `pnpm exec vitest run $F/yes-and-money.test.ts -t "yes for|stopped"`. A workflow goes on twice, also after a stop. A site's second version goes out on the yes for the first. A yes for a card that isn't there is taken.
- One web name for two sites: `pnpm exec vitest run $F/yes-and-money.test.ts -t "web name"`. Both get it.
- More than the plan has: `pnpm exec vitest run $F/yes-and-money.test.ts -t "limits|money than"`. The plan in the bag says 0 made apps and 50 messages, and the budget in the same bag gives any number. Its free plan has no limit in money, and the one in `plans.json` has $1.50.
- Payment news that is empty, broken or names nobody: `pnpm exec vitest run $F/yes-and-money.test.ts -t "paid plan"`. Each is read as a paid `pro` plan of `ws-fake`.
- Cards in a chat app: `pnpm exec vitest run $F/yes-and-money.test.ts -t "card"`. One with 100,000 letters and one with an amount "fit", and what's sent leaves out the recipients, the content and the buttons.

## Faults: computers, browsers, control

- Two helpers on one computer: `pnpm exec vitest run $F/machines.test.ts -t "lease"`. The old lease hands the computer over a second time. After a handover the fake machine refuses the new helper and serves the old one. An old lease destroys the disk and types keys, and the browser looks at no number.
- A computer that was destroyed, stopped or made from a copy: `pnpm exec vitest run $F/machines.test.ts -t "destroyed|stopped computer|copy"`. The first comes back empty, the second runs commands, the third has no files.
- Paths, folders, a stop signal, long output, the disk: `pnpm exec vitest run $F/machines.test.ts -t "write to|folder|signal|output|disk"`. None is looked at.
- Needs for Windows and a graphics card: `pnpm exec vitest run $F/machines.test.ts -t "level 3"`. It picks level 0, no machine.
- A browser's inner address, going back, a live address: `pnpm exec vitest run $F/machines.test.ts -t "own network|goes back|live address"`. The address of the cloud's metadata opens, back stays where it is, and the live address is the same each time.
- Two people and one screen: `pnpm exec vitest run $F/machines.test.ts -t "control"`. The second takes control from the first, anyone hands it back and the helper sees again, and a watcher is told that they themselves have control when nobody has.

## Faults: what is kept and given back

- Values changed after they were handed in or out: `pnpm exec vitest run $F/data.test.ts -t "keeps|already given"`. The tables, the memory, the search index and the list of versions hand out their own rows, so code that forgets to save passes its tests.
- Keys in a text and in a stream: `pnpm exec vitest run $F/data.test.ts -t "takes a key"`. Nothing is found or removed.
- Addresses inside our own network: `pnpm exec vitest run $F/data.test.ts -t "does not call"`. All four answer 200.
- More results than one page: `pnpm exec vitest run $F/data.test.ts -t "page by page"`. There's no cursor, so the rest can't be reached.
- A memory by two of its words, a connection that signs in again, a screen with no fault: `pnpm exec vitest run $F/data.test.ts -t "its words|same connection|no fault"`. Not found, a second connection, and no screen with no reason.
- The fake client that `contracts/protocol/client.ts` names: `pnpm exec vitest run $F/data.test.ts -t "fake client"`. There is none, and the four hooks of every block need it.

## Faults: the suites

- Right ones: `pnpm exec vitest run $F/suites.test.ts -t "right one"`. A clock that goes on and an id source that never repeats are refused, so no real one can run these two suites.
- Fourteen broken ones: `pnpm exec vitest run $F/suites.test.ts -t "broken one"`. All fourteen pass, among them a file store that empties everyone's files, a search that finds another customer's things, and a gate of rights that always says yes. The suites mostly look at whether an answer is `ok`.

## What held

- No real time, chance or network in any of the 48 fakes, in their whole suite: `pnpm exec vitest run $F/holds.test.ts -t "needs no real time"`.
- The clock, moved and set, each alone: `pnpm exec vitest run $F/holds.test.ts -t "clock only"`.
- Two customers with the same bytes, one of whom deletes: `pnpm exec vitest run $F/holds.test.ts -t "two customers"`.
- Bytes of a file changed by the caller, and two writers at once: `pnpm exec vitest run $F/holds.test.ts -t "bytes of a file|two writers"`.
- A sign-in state three times at the same moment, in another app and made up: `pnpm exec vitest run $F/holds.test.ts -t "sign-in state"`.
- A hold settled twice at once, settled after it was given back, and work that breaks: `pnpm exec vitest run $F/holds.test.ts -t "settles a hold"`.
- One hand started twice at once, and one key run twice at once: `pnpm exec vitest run $F/holds.test.ts -t "one machine"`.
- Paging through a table while rows come in: `pnpm exec vitest run $F/holds.test.ts -t "pages through"`.
- Two bags of doors: `pnpm exec vitest run $F/holds.test.ts -t "two bags"`.

## Known limits, without a failing test

Found by reading `packages/testkit/src`. No written rule settles them, or the door gives no way to see them.

- No fake takes a clock. They all stand at January 5, 2027, 9:10 AM in Kolkata, and `fakeClock()` starts at 1970. So nothing runs out: a sign-in state after 10 minutes, control after 30, a hold after 15, a message after 5. An optional clock as the one argument, as `services.ts` says of every door, would let K08, K11, S04 and K27 test that.
- `Clock` has only `now()`, so there are no timers and no order of firing to check. `advance()` also takes a negative number.
- The tables that are only `Seen` (messages, approvals, runs, schedules, workflow runs) can't be filled, so a block that draws a card can't get one from the fake store. Nor can a test see what `Audit`, `Mailer`, `Notifier`, `Runs.tell` or `ActorDoor` were given, or what money was spent.
- `SearchIndex.find` shows a colleague the things of someone's own agent. The port names no owner, so the fake can't know. `Sessions.caller` makes anyone the owner of any workspace that's asked for.
- `Vault` and `Budget` don't keep the person or the `dedupeKey` they're given, and the doors give no way to see it. The same `dedupeKey` can be held and settled twice.
- The suites of `contracts/suites.md` are F17's, and its tests ask for fakes of its own beside them. So there will be two sets of fakes for computers, browsers, connectors and chat apps, and `fakeDoors()` gives the weaker one. Beyond the cases above, the ones here know no time limit, no memory limit, no links, no typed text, no sign-in and no edits or press buttons.
- A call for control while another ask waits leaves that ask open, so the helper stays blind after the handing back. `take()` without an ask gives `NOT_FOUND`, and no rule says who asks when the person presses "Take control" first.
- The router looks at neither its stop signal nor `maxUsd`. The prompt builder leaves the instructions, the memory and the plan out of the messages.
- A table's cursor is a number of rows, so a row that's removed between two pages makes one skipped. A filter on an object, such as `startedBy`, matches nothing.
- `portSuites.ChannelAdapter` signs with a header of its own and `portSuites.NetGuard` calls `example.invalid`, so no real one can pass them.
