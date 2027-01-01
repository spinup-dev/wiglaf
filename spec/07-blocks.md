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
