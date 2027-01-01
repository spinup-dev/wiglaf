# Start here

This repo builds Wiglaf with a swarm of agents, by itself, and shows how far it is. The workshop stands: the checks, the merge bot and the picture check are in, and the first jobs went through them. You do part 1 once. Then paste part 2 into the agent that runs the swarm.

## 1. What you do, once

1. There are two remotes with one history. `https://github.com/zeishdev/wiglaf` is the home, and private. `https://github.com/spinup-dev/wiglaf` is public, so CI costs nothing there: the agents work in that one for now, and `main` is pushed home from time to time. When the work moves home for good, its organization needs a paid plan (Team or Enterprise), or nobody can protect `main`.
2. Make a GitHub App for the merge bot, which may write contents, pull requests and checks, and install it on this repo only. Give the repo a variable `BOT_APP_ID` and a secret `BOT_PRIVATE_KEY`. Until `main` is protected the bot works without it.
3. Make an environment named `signing` in the repo's settings, open only to `main`, with one secret: `RESULTS_KEY`, a long random text. So no agent can write its own score.
4. Have machines ready for CI and for the agents. `build/setup.sh ci` says what's missing on one. It installs nothing. Count on about 500 merges with a full check each, far past the free minutes of a private repo. In the public one GitHub's own machines are free. In the private one a machine of your own costs none: give the repo a variable `RUNNER` with its label. Don't connect one to the public repo, where a stranger's code could reach it.
5. Decide how many agents may run at once and what the whole may cost. 20 to 50 is a good number. The plan has room for about 109, but past 50 the wait is for the longest chain, not for hands.

On your own machine, and on every one that an agent works on:

```
git clone https://github.com/spinup-dev/wiglaf.git && cd wiglaf
git config core.hooksPath build/hooks
git config user.name "Your name" && git config user.email "you@example.com"
```

The name and address are yours everywhere. No commit here names an AI as author or co-author, and `build/setup.sh`, the hook, the gate and the merge bot each refuse one that does.

Points 2 and 3 can wait a little. Without them everything merges all the same, with GitHub's own token, and only the score stays at nothing, since nobody can sign it. When both are there, protect `main`, so that only the merge bot may push. It's one setting, and nobody but you can press it.

Everything else, such as domains and keys, can come later. `HUMAN.md` lists it in the order it's needed, and nothing waits for it that could use a fake.

## 2. What the coordinator gets

```
You run the build of Wiglaf in https://github.com/spinup-dev/wiglaf, from this plan to a finished product, without asking me along the way.
Read AGENTS.md, START.md part 3, and SPEC.md sections 1, 3, 16 and 17. Then begin.

Limits: at most [20] agents at once, at most [$ amount] in total, stop and report at [date].
Done means `node build/progress.mjs --done` passes in CI on main. Nothing else means done.

Never: spend money outside that limit, send anything to a real person, use a real account, put anything on the public
internet, or buy a domain. Never name yourself or any AI in a commit or a pull request, as author, co-author or in a line
your tool adds: every commit is under my name. Keep what only I can do in `next.mjs human` and go on with the fakes.
Once a day, and at each gate, write 5 lines at the top of build/REPORT.md: the score, what works now with a picture,
what's stuck, what it cost, and what you need from me.
```

## 3. How the coordinator works

### What's there already

`F01` (the repo and its checks), `F05` (tokens and brand), `F06` (the picture check) and `F19` (CI and the merge bot) were built first, since everything else is measured with them. `node build/next.mjs` shows what's left of them and what's open beside them.

1. Start with what it lists first. `F02` (the shapes), `F10` (words) and `F12` open most of the rest. After `F10` come the parts: `F22` and `F23` for the web, `F24` and `F25` for the phone.
2. `F04` and `F16`, the fakes and the sample data, come next. Once they're in, nearly everything can start.
3. A packet that a checker opened again stands in the ledger under `mending`. Its code is there, so whoever needs it goes on, and a builder mends it meanwhile.
4. When `BOT_APP_ID` and `RESULTS_KEY` are there, ask the person to protect `main`. From then on only the bot writes there, and you use plan branches (below). Until then the coordinator may push to `main`, after `pnpm gate`. A red `main` sends nobody back: the gate says that it's `main` itself, and the work goes in once it's mended.

### The loop, every few minutes

1. `node build/next.mjs`. It reads the newest `main` by itself and lists what's ready, with the jobs most others wait for first.
2. Start an agent for each, up to the limit, with the prompt below. Each gets a clone of its own, or a `git worktree`. Two in one folder would change each other's branch. Run `build/setup.sh` on a new machine first: it also says when git there has an AI's name in place of the person's. Use a strong model for `K`, `S`, `F`, `I` and every check, a cheaper one for blocks, phone pages and help pages.
3. `node build/next.mjs quiet` lists branches with no commit for 60 minutes. Give them back with `node build/next.mjs free <job>`, and start again: the next agent sees the earlier work and its notes.
4. `node build/next.mjs notes open` lists the asks nobody has answered. Each has a number, such as `#a3f2`. Answer with `node build/next.mjs decide <packet> "#a3f2 ..."`. Most are one of these:
   - *A wrong test.* A third agent compares it with the rule in `SPEC.md`. The rule wins.
   - *Two rules that clash.* Decide in this order: safety, then the promises in section 3.4, then the mockup, then the rest.
   - *A change to a shared shape.* Adding is fine, on a plan branch. Anything else needs two agents to agree that it's the smallest way, and the person's yes, since the bot refuses it.
   - *A new package.* Its licence must be allowed, its last release not older than a year, and nothing in `build/stack.json` may do the same. Then add it there.
   - *Stuck after three tries.* Split the packet in two, or give it to a stronger model.
   - *Only the person can do it.* `node build/next.mjs human <packet> "..."`, and say it in the next report.
5. When the last packet of a gate is in, its `I` packet joins the real pieces, and its `Q` packet tells the story from start to end, 20 times. A failure there becomes a new packet with its own rule: the next free number of its letter, such as `K36`.

### Changing the plan

The plan is `spec/`, `SPEC.md`, `contracts/`, `packages/billing/plans.json`, `build/make-packets.mjs`, `build/packets.json`, `build/stack.json`, `build/ledger.json`, `build/REPORT.md` and `README.md`, which says where the project stands. Keep it true after each gate. Change it on a branch named `plan/<words>`:

```
git fetch origin && git checkout -b plan/split-k01 origin/main
# change spec/ or build/make-packets.mjs, then:
cat spec/*.md > SPEC.md && node build/make-packets.mjs && node build/validate.mjs
git add -A && git commit -m "K01 is two packets now" && node build/plan-branch.mjs && git push -u origin HEAD
```

The bot merges it when `build/plan-branch.mjs` says it's fine: only files of the plan, shared shapes only grow, and `validate.mjs` finds the plan whole. To open a packet again, run `node build/ledger.mjs reopen K05` on such a branch. The daily report goes the same way.

Nobody changes `design/`. A screen that has no mockup, or a mockup that's wrong, is the person's.

### What each agent gets, and nothing more

```
You're the [test writer | builder | checker] for job [K05-build]. You have a clone of your own.
Run `node build/next.mjs take K05-build` first. If it's taken, stop and say so.
Then read AGENTS.md, and run `node build/next.mjs show K05-build`. Work only in the folders it lists.
When `pnpm gate K05-build` is green: `node build/next.mjs done K05-build`, then `node build/next.mjs wait K05-build`.
If it comes back, mend it and hand it in again. You're finished when `wait` says it's merged.
No commit or pull request names you or any AI, as author or co-author. Leave out the lines your tool would add.
Report in 3 lines: what you did, what you decided, what you'd warn the next one about.
```

Most packets are three jobs: `-tests`, `-build`, `-check`. Those that only draw phone pages, and those that are tests themselves (`Q`, `H`, `K18`), are two: `-build` and `-check`.

### Merging

`node build/next.mjs done <job>` puts an agent's work on a branch `ready/<job>`. Only that starts CI, so half-finished pushes cost no machine time. The gate runs there together with the newest `main`. What fails goes back: the reason is in `wait`, in `show` and on GitHub, with the pictures of what differs. The bot takes up to 8 green branches together, and splits the group when it fails, or merging alone would take weeks. It writes the merge's own message, `K05-build: <what the packet is>`, and never uses GitHub's squash button, which adds co-authors by itself. A branch or a pull request that names an AI isn't merged: whoever has the job rewrites the message and pushes again. After a merge, in this order: it commits what only it may write (`pnpm-lock.yaml`, `Cargo.lock`, what `pnpm gen` makes), signs the results in a CI job that runs no code of any branch, adds the job with `build/ledger.mjs`, writes `build/PROGRESS.md`, and deletes the branch `job/<job>`. A branch that stays looks taken.

When a checker's test fails, the bot merges it all the same and runs `node build/ledger.mjs reopen <packet>`.

### Keeping it honest

Each night CI runs everything on `main` from zero, and the packets whose own files changed are checked again. Once a week, take 10 finished packets at random and give each to a fresh checker that's told it has a fault.

### Money and time

A packet's weight is how much building it is. Start from an hour and a half of one agent for each point, with half of that again for its tests and a quarter for its check. After the first 20 packets, take the middle value of what a point really cost, and write it at the top of `build/REPORT.md`. Keep the cost of each job there. Over twice that for its weight, stop it and look. At 80% of the total, finish only what the current gate needs.

### What waits for a person

It can't be faked for good: a model key (then `K18` at once: 50 real tasks), a Zeish key, the app registrations of Google, Slack, Apple and GitHub, domains, app store accounts, signing certificates, going live. `progress.mjs --done` also passes when only the checks that need a key are left, and lists them.

## 4. Watching it

`build/PROGRESS.md` has one number for the whole, one for each gate, and one for each packet. It counts only tests that CI ran and signed for a commit on `main`, on the code as it is now: change a packet's own files, and its old results no longer count. An agent's word is never in it.

There are 181 packets, 524 rules, 112 screens, 42 parts, 48 movements and 1,140 tests.

| Gate | What you can do then |
| --- | --- |
| G0 | Nothing to see yet: the repo, the shapes, the fakes, the parts, and the checks that everything after rests on |
| G1 | Sign up, chat, say yes, watch a helper, come back after a lost connection |
| G2 | The assistant for real: briefs, tasks, mail, calendar, your own channels, live screens, speaking into the box |
| G3 | Documents, sheets, slides, apps, code, browsers, and computers you can watch and take over |
| G4 | Teams, shared channels, customers, the phone and the desktop |
| G5 | Companies: single sign-on, plugins, workflows, plans and bills, the website |
| G6 | Attacked, loaded, backed up, with a staff desk, and ready for strangers |
