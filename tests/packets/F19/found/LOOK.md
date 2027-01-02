# Another look at F19

Everything ran in small repos with a bare remote beside them, never on GitHub. The 12 faults of the last checker were mended: all 53 tests in this folder passed with `npx vitest run tests/packets/F19/found/`, before the new tests were added. The new faults have a test beside this file each, and the top of that test names the file and the line.

## What broke

The first four matter most.

- An AI's own address passes as a person's, `npx vitest run tests/packets/F19/found/ai-mail.test.ts`: `build/commits.mjs:26` names `anthropic.com` but not `claude.ai` or `claude.com`. An author `Meera Rao <meera@claude.ai>` commits and `build/commits.mjs range` says nothing, though `noreply@anthropic.com` is refused
- A job name with anything on the end stands in the ledger, `npx vitest run tests/packets/F19/found/ledger-name.test.ts`: `build/ledger.mjs:10` splits `K12-build-2` into `K12` and `build`, takes it for a real job and writes it to `build/ledger.json`. The gate refuses that name now, the ledger does not, and `tools/ci/night.ts` then throws on `findJob("K12-build-2")` every night
- The gates on main never look at main's own commits, `npx vitest run tests/packets/F19/found/main-history.test.ts`: `tools/gate/main.ts:72` asks for `rangeFaults(`${baseOf()}..HEAD`)`, and on main `baseOf()` is `merge-base(origin/main, HEAD)` = `HEAD`. The range is empty, and `tools/ci/night.ts:16` sets `GATE_BASE=HEAD` too. A commit naming Claude as co-author sits on main and `node tools/gate/main.ts` says "The repo is green"
- A picture on the phone is never looked at, `npx vitest run tests/packets/F19/found/phone-pictures.test.ts`: `tools/gate/later.ts:42` only starts the web's Playwright and only asks `notLookedAt(ofWeb)`. With F18's phone runner in place that exits 0 and opens nothing, a packet with only phone screens (P01) gets `[]`, no fault and no results
- A builder may rewrite its own package.json, `npx vitest run tests/packets/F19/found/own-package.test.ts`: `tools/gate/scope.ts:54` lets a manifest in the packet's own folder through `mayChange` first, so `onlyAddsPackages` never runs. Adding `"scripts": { "postinstall": ... }` and `"private": false` to `packages/audit/package.json` gives an empty scope answer, though SPEC 16.1 allows only a line from `stack.json` and today's stack check looks only at dependencies
- A branch that breaks a built packet's picture goes in, `npx vitest run tests/packets/F19/found/picture-red.test.ts`: `tools/ci/group.ts:88` runs the gate without a job name (which checks no pictures), the Rust tests and Vitest, but never `pictureFaults` of a built packet. With B09 built and its Usage picture failing, `ready/F05-build` is still in `group.good` and main is red until the night
- The night runs no Rust test, `npx vitest run tests/packets/F19/found/night-rust.test.ts`: `tools/ci/night.ts:8` says every test of every packet that's built, but calls only `runVitest` and `pictureFaults`. F13-build is merged, its `kit_4.rs` fails, and night says "1 built packets, all still right"
- A ledger that cannot be read crashes the plan check, `npx vitest run tests/packets/F19/found/plan-ledger.test.ts`: `build/plan-branch.mjs:20` reads `.merged` without looking at its shape. `{}` throws `TypeError: Cannot read properties of undefined (reading 'filter')` instead of a reason, and a missing `build/ledger.json` is refused only as `validate.mjs: ` with nothing after it

## What held

- A symlink replacing a file that is already there, `node tools/gate/main.ts` via `ask(..., 'scope')`: the type change is caught as "is a link to another file", as is a new link
- F01 changing its own `build/rules/jscpd.json`, `ask(repo, 'F01-build', 'scope')`: allowed, the frozen-folder check does exempt a packet's own folder
- A checker branch lands with a failing found test and another packet's branch goes in next, `node tools/ci/group.ts` then `node tools/ci/land.ts` in a small repo: the check opens the packet and removes its build from the ledger, so built-packet tests are not run for it and the other branch is taken
- A ready branch and the gitleaks range, `node tools/repo/secrets.ts` with a fake gitleaks logging its arguments: a local `job/K12-build` gets `--log-opts origin/main..HEAD`, a `ready/K12-build` as CI checks out gets `--log-opts HEAD`. Other remote branches are no longer read; main's own history is still read for every job, but a leak there makes main itself red
- A plan branch that only moves a line in a shared shape, `node build/plan-branch.mjs`: refused with "loses something" though no word is gone, because the check looks at diff lines, not the words. A plan is not meant to reorder shapes, so this was kept as a question, not a fault

## For the builder

All of the files named above are F19's own: `build/commits.mjs`, `build/ledger.mjs`, `build/plan-branch.mjs`, `tools/gate/main.ts`, `tools/gate/job.ts`, `tools/gate/scope.ts`, `tools/gate/later.ts`, `tools/ci/group.ts`, `tools/ci/night.ts`. The phone runner itself is F18's (`tests/visual/phone/run.ts`); F19's `pictureFaults` has to start it or fail for its missing results, as it does for the web.
