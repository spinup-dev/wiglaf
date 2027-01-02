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

## Retest after the mend

Run from the repo root with `GIT_CONFIG_GLOBAL=/tmp/clean.gitconfig` on this machine so the global build/ exclusion stays out of the fixtures. The first eight files above are historical findings. All 27 cases passed again, including Clippy on stable. The gitleaks argument test uses a fake. The real binary was unavailable.

- Repeat every old case, `pnpm exec vitest run tests/packets/F01/found --exclude '**/pins.test.ts' --exclude '**/search.test.ts'`: eight files passed.
- Node patch 10 where patch 1 was pinned, `pnpm exec vitest run pins.test.ts -t 'longer Node'`: stack accepted the longer version.
- A Rust pin left in a comment above a different channel, `pnpm exec vitest run pins.test.ts -t 'commented Rust'`: stack accepted the active older toolchain.
- Compose service on one line, `pnpm exec vitest run pins.test.ts -t 'inline service'`: stack missed node:20.
- Quoted Compose key, `pnpm exec vitest run pins.test.ts -t 'quoted image'`: stack missed node:20 again. Docker resolved both inputs with `docker compose -p check -f - config --images`.
- Root inline dependency table in a crate, `pnpm exec vitest run pins.test.ts -t 'inline dependencies'`: stack missed serde. Cargo read the dependency with `cargo +stable metadata --offline --no-deps --format-version 1` in a standalone fixture.
- Search by exported alias, `pnpm exec vitest run tests/packets/F01/found/search.test.ts`: an index that re-exports recall as recallNotes gets no public match.
- Mixed case, `node tools/find.ts PoLiCyGaTe`: found the contract and the package factory.
- Empty search, `node tools/find.ts`: printed usage.
- Unmatched bracket, `node tools/find.ts '['`: returned no public match without crashing.
- Two checks of a fresh checkout, `node tools/gen/main.ts --check & node tools/gen/main.ts --check & wait`: both named the same stale test manifest, words and Rust output.
- Generate twice, `node tools/gen/main.ts && node tools/gen/main.ts && node tools/gen/main.ts --check`: three files written, then no changes, then all 12 current.

Use `pnpm run find` to invoke the local script. On pnpm 12.31.0 the shorter spelling ran a registry search. The alias test calls the local script directly.

## Third look: what the first repair did not cover

Run from the repo root. On this Mac, `TMPDIR="$(realpath "$TMPDIR")/"` and `GIT_CONFIG_GLOBAL=/tmp/clean.gitconfig` (an empty file) keep the global `build/` ignore out of the fixtures. The old cases were run again first: `pnpm exec vitest run tests/packets/F01/found --exclude '**/pins.test.ts' --exclude '**/search.test.ts' --exclude '**/edges.test.ts'` passed all 10 files (33 tests). The new cases are in `edges.test.ts`; every one below that names a fault fails now.

- A pnpm 12 lockfile, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'pnpm 12 lockfile'`: pnpm 12.31.0 writes `importers:`, then `catalogs:`, then `importers:` again. `lockFaults` cuts the file at the first `importers:` and never reads the catalogs. A zod 4.6.6 catalog under stack's 4.6.7 passes.
- A missing Cargo.lock, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'asks for Cargo.lock'`: a repo with `crates/core` and no `Cargo.lock` passes, though a missing `pnpm-lock.yaml` is named. Nothing holds the Rust versions.
- A Dockerfile compose chooses itself, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'own filename'`: compose with `dockerfile: release.Dockerfile` and `FROM node:20` there passes, because `stack.ts` scans only names that begin with `Dockerfile`. `docker compose ... config` resolves the build to that file.
- A folded Compose image, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'folded block'`: `image: >-` with the approved `node:26.15.1-slim` is refused as the image `>-`. Docker Compose 5.5.0 resolves it to `node:26.15.1-slim`.
- A literal Compose image, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'literal block'`: `image: |-` with the approved image is refused as the image `|-`. Docker Compose resolves it too.
- A Compose image through an anchor, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'YAML anchor'`: `x-image: &base node:26.15.1-slim` and `image: *base` is refused as the image `*base`, though Docker Compose resolves the alias.
- A Compose environment key called image, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'environment variable called image'`: a valid `image: node:26.15.1-slim` plus `environment: { image: cover.png }` is refused over `cover.png`. An `image` label is refused the same way.
- A continued Docker `FROM`, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'joined over two lines'`: `FROM \` + newline + `node:26.15.1-slim` is refused as the image `\`. Docker 29.8.2 builds that Dockerfile.
- An ARG after FROM, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'ARG that stands after FROM'`: `ARG BASE=node:20`, `FROM ${BASE}`, then `ARG BASE=scratch` passes. Docker keeps the earlier global ARG for FROM; the later `scratch` is only for the stage, and hides node:20.
- A Dockerfile with a byte order mark, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'byte order mark'`: `\uFEFFFROM node:20` passes. Docker 29.8.2 builds the same file and reads the FROM.
- A server entry with an ESM ending, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'ESM entry'`: `.mts`, `.mjs` and `.js` under `services/` are not followed, so a chart package that reaches React is not named by SHP-3. `.ts` and `.tsx` are.
- A public name behind `export *`, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts -t 'passes another module on'`: `packages/memory/index.ts` with `export * from './notes.ts'` hides `browseNotes`, also when a second barrel stands between. A named re-export already works, and still does.
- Three gen --checks at once, `node tools/gen/main.ts --check & node tools/gen/main.ts --check & node tools/gen/main.ts --check & wait`: all three named the same three old files and all exited 1. No half-written answer.
- Five gen writers at once, `for i in 1 2 3 4 5; do node tools/gen/main.ts & done; wait`: all exited 0, then `node tools/gen/main.ts --check` said all 12 files are new. The files were put back before this branch was committed.
- A clean clone, `git clone . /tmp/clean && cd /tmp/clean && node tools/repo/stack.ts && node tools/repo/ignores.ts`: both passed, and `node tools/find.ts Button` found the part and the controls. `pnpm install --frozen-lockfile` refuses this lock because main has no `packages/protocol` importer; CI already installs with `--no-frozen-lockfile`, so this is a warning, not a failing F01 test.
- Other encodings, `pnpm exec vitest run tests/packets/F01/found/edges.test.ts`: a byte order mark in `Cargo.toml`, `rust-toolchain.toml` and `.node-version` is still caught; one in `package.json` makes check:stack stop with a JSON syntax error (it blocks, but with a stack trace). Windows and old-Mac line ends in Cargo's files are caught. The byte order mark in a Dockerfile is the one that passes.


## Fourth look: the reader of Compose files, and the lock file's ranges

Run from the repo root, with `TMPDIR` and `GIT_CONFIG_GLOBAL` as in the third look. All 259 tests of F01 passed before anything was added. What is new is in `images.test.ts`. It also holds the builder's last mends, which had no test.

What broke. Each has a failing test:

- An image without a version whose step has the same name, `pnpm exec vitest run tests/packets/F01/found/images.test.ts -t 'step has the same name'`: `FROM node AS node` passes, though `FROM node AS build` is refused. The step's name is known before its own image is judged. Docker 29.8.2 does go to docker.io/library/node for such a line.
- A Dockerfile called gateway.Dockerfile, `pnpm exec vitest run tests/packets/F01/found/images.test.ts -t 'gateway.Dockerfile'`: `FROM node:20` in it passes, unless a compose file names that Dockerfile. Our compose file takes ready images, so it names none. `Dockerfile.dev` is looked at.
- A crate from git, `pnpm exec vitest run tests/packets/F01/found/images.test.ts -t 'crate from git'`: `redis = { git = "..." }` passes, in a crate and beside the list in the top Cargo.toml. Nothing names redis in build/stack.json. A package.json with an address in place of a version is refused. Cargo reads the line with `cargo metadata --offline --no-deps`. A crate of our own with only a `path` has to keep passing, and has its test.
- Old overrides in the lock file, `pnpm exec vitest run tests/packets/F01/found/images.test.ts -t 'finds a lock file'`: after a new override in build/stack.json and `--write`, an old pnpm-lock.yaml still passes, also one with no overrides. An old catalog is named. `pnpm install --no-frozen-lockfile` in CI mends the lock there.

What held:

- The builder's mends, `pnpm exec vitest run tests/packets/F01/found/images.test.ts -t 'stays mended'`: merge key, aliased service, one-line JSON, value on the next line, key after a nested map, dockerfile_inline, FROM over an empty line and FROM scratch are all right.
- 71 Compose files against Docker Compose 5.5.0, `docker compose -p f01chk -f - config --format json` beside `imagesIn('compose.yaml', text)`: the same images for anchors, flow over many lines, comments with braces, block values in lists, CRLF, a byte order mark, services called image or labels, and our own compose file. What differed stands under the limits.
- 26 Dockerfiles, `node -e "import('./tools/repo/images.ts').then((m) => console.log(m.imagesIn('Dockerfile', 'FROM --platform=linux/amd64 node:20 AS b\nFROM b\n')))"` and others like it: two mounts in one RUN, a mount between quotes, lower case, tabs, CRLF, a comment inside a continued line, and a step by number are right.
- Ranges in the lock, `node tools/repo/stack.ts` on small repos: `~1.7.0` takes 1.7.9 and refuses 1.8.0, `~58.1.5` refuses 58.1.4, `^0.2.3` refuses 0.3.0, `1.33.1-dev57.0` refuses dev58. Quoted keys and CRLF are read.
- Doors that pass each other on, `node tools/find.ts browseNotes`: a circle, `export * as`, `export type *` and a path without an ending all work.

Known limits, left without a failing test, because this repo is unlikely to hold them or because the answer is a loud no:

- Pre-releases, `node tools/repo/stack.ts`: `~1.7.0` takes 1.7.0-rc.1, and `^0.0.3` takes 0.0.4. Both are wrong, but pnpm doesn't lock them for these ranges and stack.json has no caret. A short range such as `~1.7` is always refused.
- A heredoc, `node tools/repo/stack.ts`: `RUN python3 <<PY` and then `from os import path` is refused over an image called os. Main before the third repair did the same.
- The first line `# syntax=docker/dockerfile:1`, `node tools/repo/stack.ts`: passes unseen, though Docker fetches that image too. Whether STK-1 means it is a question for the plan.
- An image key under build args, annotations or logging options, `node tools/repo/stack.ts`: refused, though it is no image. So is the text `image: x` on a later line of a quoted value.
- Rare YAML, `node tools/repo/stack.ts`: `? image` passes unseen. `!!str node:20` and `"node\x3a20"` are refused.
- Rare Dockerfile lines, `node tools/repo/stack.ts`: several names in one ARG and `ONBUILD COPY --from` pass unseen. `ARG V=${V}x` stops the check with a stack overflow. An empty ARG with a stand-in, `${V:-20}`, loses the stand-in, and is refused.
- Patches in Cargo.toml and images in a workflow, `node tools/repo/stack.ts`: `[patch.crates-io]` and `image:` under `.github/workflows` are not looked at. The workflows have no image today.
- A door that passes a folder on, `node tools/find.ts browseNotes`: `export * from './domain'` stops the search with EISDIR, and `'./notes.js'` or `'@app/notes'` finds nothing. Types and lint allow the first. Every such line in the repo today ends in .ts.
