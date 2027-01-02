# F16, a second look

Run from the checkout root, after `pnpm install` and `pnpm gen`.

The world was made as Meera, Dev, Lina, Kabir, "a new person" and nobody, at each time of `design/screens.json`, and every command it answers was run.

## Faults that show one person another's data

Mend these first.

- **Nobody signed in gets the whole workspace.** `pnpm exec vitest run tests/packets/F16/found/nobody-in.test.ts`: `makeLanternWorld({ as: null })`, `'a new person'` and `'Kabir'` (invited, not joined) hold the channel's messages, all customers and invoices, files, tasks, runs and computers. Everyone who isn't Meera gets what isn't in `makeOwn`. SignIn, SignUp, Invited and Welcome are made for exactly these three. Rules: SPEC.md 5.1, ACC-3.
- **Dev and Lina get Meera's tasks and her schedule.** `pnpm exec vitest run tests/packets/F16/found/own-tasks.test.ts`: the contract for Kaveri, the photographers, the sales page with Ledger's note, the budget, and the runs of her own three watches. Rules: `commands.ts` ("it runs in the person's own agent"), SPEC.md section 4, and the world's own README on the schedule.
- **They get other things of hers.** `pnpm exec vitest run tests/packets/F16/found/own-things.test.ts`: "Meera's MacBook" (also by search), the channel `vendors` that only she is in, the file "Morning brief", and the ids of her private Gmail, Calendar and Drive inside Quill, Scout and Ledger, in `helpers.list` and in `rooms.list`. Rules: DAT-11, SPEC.md 6.6 and section 4.
- **Money without the right.** `pnpm exec vitest run tests/packets/F16/found/money-rights.test.ts`: `usage.month` gives Lina, a member, what each colleague spent, and `billing.get` gives Dev and Lina the card and the receipts. Rules: `UsageMonth.people` ("only for an owner or an admin"), `RIGHTS.billing`.

## A fault that stops work on chat

- **The chat can't be read.** `pnpm exec vitest run tests/packets/F16/found/own-chat.test.ts`: `world.chat` is there, and `chat.chats` and `chat.messages` throw "no answer yet". "Read 2 emails, checked the budget", 40s, is left out too, though `MessagePart` has `did` for it and Chat draws it. Rules: the world's README, `work.ts`.

## Faults against the story

- **A yes counts for the wrong person.** `pnpm exec vitest run tests/packets/F16/found/whose-yes.test.ts`: at 11:40 Dev's card makes Meera's number 3 where 2 things wait, and at 9:35 her card makes Dev's 1 where nothing waits. Lina gets both. Rules: `TaskCounts`, SPEC.md 10.3.
- **Two truths in one minute.** `pnpm exec vitest run tests/packets/F16/found/story-times.test.ts`. Rules: KIT-7, the story's rule on `at`, the world's README.
  - 9:12: the badge email is in Sent, and its card still waits for the yes.
  - 9:35 and 11:40: the sign-up fix waits for a yes, and its line is "Running checks". The story has a line for each of these states.
  - 14:15: flowers cost ₹12,500 in the budget and ₹17,000 in the two tables beside it. The story says ₹17,000 at 14:15.
  - 17:52: the page is back on version 8 while the card to go back still waits. The recorded PhoneLiveAlarm says version 9.
  - 21:40: Scout reads portfolio 4 of 9, and a card of the same world says that he narrowed it to two.
- **Filters that are passed over.** `pnpm exec vitest run tests/packets/F16/found/filters.test.ts`: `activity.page` ignores `day`. `usage.month` gives January for December. `library.list` from "me" gives Meera Lina's whiteboard and Lina Meera's sheet. `records.find` never finds a date with `less` or `more`, because `invoices.due` is text and is compared as a number. Rules: the inputs in `contracts/protocol`.
- **"Why this?" with no query behind it.** The smallest one, `pnpm exec vitest run tests/packets/F16/found/why-this.test.ts`: LiveWhy, PhoneLiveCab, PhoneLiveWhy and PhoneLiveNight name 2 or 3 sources each and ran no query. Rules: `madeFrom` in `screen.ts`, GEN-10. K31's checker will meet it.

## What held

- A real browser, `PACKET=F16 PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts packets/F16`: through Vite's dev server, in Hindi and New York, a page makes the same bytes as Node and gets the same answer. At `760933e` it couldn't: the world read the story with `node:fs`. That was mended while this look went on.
- The same bytes in five time zones and languages of the machine, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "five time zones"`: Kolkata, New York in Hindi, Kiritimati in Turkish, Chatham in Arabic, and UTC with `LANG=C`, at all 18 times, as four people.
- Two worlds at once, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "share no object"`: no object of one is in the other.
- Meera's mail, calendar, chat, memory, log and ideas, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "ideas, at any time"`: none of their ids or words is anywhere in Dev's or Lina's world, at all 18 times.
- Another person's id, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "looks the same"`: `tasks.get` says the same for hers and for one that isn't there.
- Paging, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "each row once"`: pages of 2 give all nine once, in order, and no cursor at the end.
- The story's numbers, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "story in numbers"`: 9 open and 3 need you at 9:10, 64 sign-ups of which 7 broken, $1.84 today, ₹2,40,000 unpaid, ₹5,00,000 split at 14:15.
- The nine recordings, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "points only at"`: each address is in the world of its person and minute, and `madeAt` is the screen's own time.
- All answers against their schemas, `pnpm exec vitest run tests/packets/F16/found/holds.test.ts -t "passes its own schema"`: every command that needs no input, as three people, at all 18 times.

## Limits, and no failing test

- `node -e "import('@app/testkit/world')"`, run in `tests/`, gives `ERR_PACKAGE_PATH_NOT_EXPORTED`. `packages/testkit/package.json` has only `"."`, and it belongs to F04. The relative path works.
- Odd pages and days: `limit: 0` gives the cursor `"0"` again and again, `limit: -1` drops the last row, `cursor: "abc"` gives an empty page, and `schedule.day` from `"x"` gives today. No rule names them, and the schema lets them in.
- `less` on money counts an empty cell as 0, so "under ₹20,000" finds sound and lights, which has no price yet.
- Helpers' runs stay visible to Dev. LiveDev draws "4 helpers are working on the rest" for him, so whether he may read their lines is for the coordinator to say. No test judges it.
- `people.list` gives a member what each colleague spent too. `Member.spentUsd` has no word on who may see it, so only `usage.month` has a test.
- At 8:20 the sales page and the photographers already have their lines of 9:10. The story knows one state of each and says so.
- The log says that Dev's own release was "on behalf of" Meera. No contract says what the field means for a person's own act.
- Priya Rao isn't in `contacts.find`, and Kiran comes without the address that the story has. `email` is optional.
- The workflow copies Dev on every reminder, and the story only on a firm one. `WorkflowStep` has `copies` on the asking step alone.
- Tasks keep `updatedAt` from the minute they began. Rows of `sign_ups_last_hour` have bare milliseconds as the title of their card.
- An answer of `queryWorld` is the world's own object, so who changes an answer changes that world. No other world is touched.
- 74 read commands have no answer, such as `docs.get`, `settings.get` and `screens.get`. Most need more than the story has.

## Three points the builder left open

**a. "Yours to do" has no status of its own. The contract has enough.** `TaskStatus` has six words, and `agent.sql` line 121 the same six. Only `suggested` and `resolved` aren't counted as open, so `suggested` is the one that keeps the story at 9. Idea and own task can be told apart: an idea has `startedBy: { kind: 'agent' }` ("it suggested this itself") and a `suggestion`, and an own task has a person, no helper and no `suggestion`. The world already does this. What's missing is a sentence, because SPEC.md 10.3 says that "an idea is a task with the status `suggested`", and TSK-4 and TSK-8 would count six ideas where TasksNext says 3. The smallest change is a comment on `suggestion` in `work.ts`: "Left out on a `suggested` task that a person started: then it's 'Yours to do', and no idea." A seventh status would be bigger: it changes `TaskCounts`, the CHECK in `agent.sql`, and every list of all statuses.

**b. Two buttons on one note.** PhoneLiveAsk draws "Call them" and "Write to them" in one panel, under "Sahyadri usually pays after a call". The `note` part has `button?: ScreenButton`, one, while `way` has `buttons: ScreenButton[]`. The recording has "Call them" alone. Parked.

**c. No `./world` in the exports of `packages/testkit`.** True, and it's the first line of the limits above.
