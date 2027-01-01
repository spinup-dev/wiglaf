# A second look at F19

What was tried on the gate, the merge bot, the signing and the commit check. Everything ran in small repos with a bare remote beside them, never on GitHub. Each fault has its test beside this file, and the top of that test names the file and the line.

## What broke

The first three matter most.

- A branch that changes the gate itself, `npx vitest run tests/packets/F19/found/own-gate.test.ts`: the gate that looks at a branch is the branch's own copy. One changed line in tools/gate/scope.ts, a weaker test and wrong code: "K12-build is green", and the bot put all three on main. The bot never asks what a job may change
- A package's gen.ts that makes files in other folders, `npx vitest run tests/packets/F19/found/made-elsewhere.test.ts`: the gate is green, and a workflow and a test of another packet landed on main. They only need "generated" in their name
- A packet's own code that writes its result, `npx vitest run tests/packets/F19/found/score.test.ts -t "second look"`: a line in test-results/pictures.jsonl, or a test named LOOK-K12, and the bot hands "LOOK-K12 passes" over to be signed. Nobody had looked
- A red main and nine branches, `npx vitest run tests/packets/F19/found/stops.test.ts -t ninth`: only the first eight names are tried, again and again. When the one that mends main is the ninth, it never gets its turn, and no further run starts
- A plan that takes a packet away while its job waits, `npx vitest run tests/packets/F19/found/stops.test.ts -t plan`: the first half of the bot breaks off with "There's no packet E04", in every run, until someone deletes a branch
- A test that reads a file in place of importing it, `npx vitest run tests/packets/F19/found/red-main.test.ts`: the bot doesn't run it when that file changes, so main gets red. Most tests of F01, F05 and F19 are like that
- One commit under two names, `npx vitest run tests/packets/F19/found/which-branch.test.ts`: green as K12-tests counts as green for K12-build. And ready/K12-build-2 is a job to the gate, and then stands in the ledger. And what was pushed to job/K12-tests after handing in is gone from the remote
- Tests that nobody runs, `npx vitest run tests/packets/F19/found/not-run.test.ts`: a rule with only a .sql, a .spec.ts or a .flow.yaml makes a green -tests job without a word, and no gate ever starts `cargo test`. A file that breaks off after its last test, or an error nobody waited for, is red in Vitest and green in the gate
- The gate of a checker, `npx vitest run tests/packets/F19/found/checker.test.ts`: a fault found in the browser makes it red, so it can't be handed in. And one line eight times is eight things tried
- Results that aren't so, `npx vitest run tests/packets/F19/found/score.test.ts -t "packages|group"`: K12 is opened again for a picture of B09 that was in the same group. And a result stays true when generated-ids.ts, written by hand, changes
- A plan that moves a file, `npx vitest run tests/packets/F19/found/plan.test.ts`: a test moved into spec/, or a shared shape with another name, isn't noticed. Taken away plainly, each is
- Names and lines, `npx vitest run tests/packets/F19/found/names.test.ts`: 14 that name an AI pass, such as "Author: Claude" and the author "Claude 4". 7 honest ones are refused, such as "Files made by the agent land in Files", which is what this product does. The title of a packet becomes a commit of the bot, so such a title would keep that packet out for good. Today none does

## What held

- A file with a Hindi name or a new line in it, and a merge with `-s ours` that undoes the work of others, `npx vitest run tests/packets/F19/found/held.test.ts -t "what a job may change"`: both are named
- The bot killed between its push and taking the branch away, `npx vitest run tests/packets/F19/found/held.test.ts -t killed`: the next run takes the branch away, main stays the same, and `wait` says merged. The note on it says "it changes nothing", and job/<job> stays until someone frees it
- A remote that takes no push, `npx vitest run tests/packets/F19/found/held.test.ts -t "no push"`: nothing has moved, and the branch waits for the next run
- Three that take one job at the same moment, `npx vitest run tests/packets/F19/found/held.test.ts -t "same moment"`: one gets it
- An AI named by --author, by --trailer, and in an old commit that's amended, `npx vitest run tests/packets/F19/found/held.test.ts -t hook`: the hook stops all three. `git cherry-pick` of such a commit gets past the hook, since git doesn't tell it the author, and the gate finds it
- A made-up test in the own folder, packages/audit/tests/packets/K12/LOOK-K12.test.ts, `node tools/gate/main.ts K12-build`: Vitest takes it for one of the packet, but the lint refuses the name
- A submodule in the own folder, `git update-index --add --cacheinfo 160000,<commit>,packages/audit/more`: the gate lets it in, unlike a link. Nothing reads through it, so it does no harm
- Every commit there is, `node build/commits.mjs range --all`: no AI in any name or line

## Not looked at

Whether the environment `signing` is really open to main only: that's a setting at GitHub. It matters, since a branch may bring a workflow of its own, and GitHub runs it.

## For the builder

F19 has only .github and tools/ci. For tools/gate and tools/gen (F01) and for build/ an `ask` is needed. The given tests in GAT-2 and GAT-3 let jobs bring files that aren't theirs, such as planted/ and build/hooks, straight to the bot, so a bot that checks the whole scope makes those red: that needs an `ask` too. A bot that refuses only changes to what the gate is made of, unless the packet owns it, goes with them, when it looks in the first half.
