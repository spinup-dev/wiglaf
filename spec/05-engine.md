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
