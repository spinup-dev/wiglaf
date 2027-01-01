# A second look at F01

What was tried on `pnpm gate` and on every check under tools/repo, tools/gate and build/rules. Each fault has its test beside this file, and the top of that test names the file and the line.

## What broke

- Names with Hindi letters or a newline, `npx vitest run tests/packets/F01/found/names.test.ts`: every check that uses `files()` passes over such a file and says nothing. The gate refuses a builder's own file with such a name. Spaces are fine
- A shallow clone, `npx vitest run tests/packets/F01/found/shallow.test.ts`: main and the branch have no commit in common, so nothing counts as changed, and a job may change any file. CI fetches everything, so only an agent's own clone is hit
- Versions in other forms, `npx vitest run tests/packets/F01/found/versions.test.ts`: `serde.version = "1"`, a crate's name between quotes, an image in an ARG, in COPY --from or after `:-` all pass. So does an old pnpm-lock.yaml with Windows line ends
- Ways to switch a check off from inside a package, `npx vitest run tests/packets/F01/found/hidden.test.ts`: a file called generated-by-hand.ts, a biome.json of its own, @public for knip, gitleaks:allow (from the manual of gitleaks 8.30.1, which isn't on this machine) and allow() inside cfg_attr
- The limits of COD-11 in Rust, `npx vitest run tests/packets/F01/found/rust.test.ts`: a crate without `[lints] workspace = true` has no limits, and no check counts the lines of a .rs file
- The gate a second time in a repo with a crate, `npx vitest run tests/packets/F01/found/leftovers.test.ts`: clippy makes target/ the first time, and then Biome finds fault with the JSON in it. So every packet with Rust turns red on its second run, though nothing is wrong. CI starts clean and doesn't see it
- Imports past the front door, `npx vitest run tests/packets/F01/found/layers.test.ts`: from one connector into another, from products/ into a package, and from a file with .test. in its name that is no test
- A check started through a link, `node /a/link/to/the/repo/tools/repo/stack.ts`: it looks at nothing and ends with 0. The test is link.test.ts. From inside the link, by a short path, it looks as it should

## What held

- A detached HEAD, `git checkout --detach` and then the scope check of K05-build: it still names the file of F05. It's the first test in shallow.test.ts
- No network at all, `unshare -rn node tools/repo/holes.ts`: it says NO and that npm's list can't be asked. It takes 70 seconds to say so
- A real package with real holes, lodash 4.17.15 in a small lock file, `REPO_ROOT=$PWD node ../tools/repo/holes.ts`: npm's own list was asked, and its three serious holes were named
- A lock file of 3 million lines, `node tools/repo/stack.ts`: right, in 0.4 s. A source file of 1.8 MB, `npx biome check --error-on-warnings .`: refused for its size, not passed over
- A gate killed in the middle, `node tools/gate/main.ts F01-check & sleep 9; kill -9 $!`: nothing changed in git, and the next run is right. Two gates at once in one clone, F01-check and F05-check, each gave its own answer
- A repo with nothing in it, `REPO_ROOT=<empty> node tools/repo/stack.ts`: stack, holes and licences stop at the missing file with a stack trace, layers says NO. Packages, ignores and sizes pass, since there is nothing to look at
- A clone in a folder called "मेरा repo", `node tools/repo/stack.ts` and the same for layers, packages, ignores and sizes: all right

## For the builder

`greenRepo()` in tests/packets/F01/help.ts has a crate without `[lints]`. A check that asks for it will name that crate too. The tests there look under one check at a time, so they should stay green.
