# F14, a second look

No fault found. What held is in the three files beside this one, so it can be run again. Nothing here keeps the web app from opening, or opens a wrong product.

Run from the top of the checkout, after `pnpm gen`, with `TMPDIR="$(realpath "$TMPDIR")/"`. The browser lines also need `PLAYWRIGHT_BROWSERS_PATH` where Chromium isn't in its usual place.

## What held

- Open the front door in Chromium from Vite's own server, with `fs.strict` on, at `localhost`, `sales.`, `SALES.`, `www.` and `other.localhost`, `PACKET=F14 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts front-door -g "the server people build with"`: it loads with all six exports and no error, and picks assistant, sales, sales, none, none. The refusal of `node:crypto` in the same server comes from `packages/protocol` (F02). The registry takes only types from there, so it never loads it.
- The same from a build, `PACKET=F14 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts front-door -g "from a build"`: the same five answers. The code has no `node:`, no `process.` and nothing of `packages/protocol`.
- Add a channel, and a route that is one file, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "new channel"`: both are listed with no other edit, and `channels/core` isn't.
- Rename a block, an actor, a route, a channel and a product, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "removed or renamed"`: `--check` says that the list is old. `gen` still runs while the old list names files that are gone, and then only the new names are left.
- Edit the list by hand in three ways, and remove it, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "check finds"`: `--check` finds all four, also `sales` pointed at the assistant's list. `gen` gives back the first bytes.
- Turn round the order in which the disk names things, with names such as `a`, `a-1`, `a1`, `a-b`, `ab`, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "same bytes"`: the same bytes.
- Folders without their marker, and a test, a note, words and an editor's leftover beside a product, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "without its marker"`: the list stays the same.
- A route as file and folder at once, `pnpm exec vitest run tests/packets/F14/found/folders.test.ts -t "there twice"`: `gen` and `--check` both stop and name the two, and the old list isn't touched.
- 34 wrong addresses, `pnpm exec vitest run tests/packets/F14/found/products.test.ts -t "opens nothing"`: `www.`, unknown ones, ones that only begin or end right, two in one header, an `@`, two ports, the address of the made apps. None opens a product.
- Capital letters, a port, a last dot, and a server whose own domain is `localhost:5173`, `app.wiglaf.example` or `sales.example`, `pnpm exec vitest run tests/packets/F14/found/products.test.ts -t " opens "`: each opens the right one, or none.
- The blocks against the table of SPEC.md 10.1, `pnpm exec vitest run tests/packets/F14/found/products.test.ts -t "every block"`: the assistant has each one once. Sales has 30 of the 40, and none that isn't there.
- `home` and `templates`, `pnpm exec vitest run tests/packets/F14/found/products.test.ts -t "each opens on"`: `today` and `records` are blocks of their product, and `sales` is one of the four templates of REC-1. The template's file comes with B27.

## Known limits, no test

- Two products on one host, a missing setting, a domain in Hindi or German letters, and a setting with `https://` in it, `node --input-type=module -e 'import {pickProduct as p} from "./packages/registry/domain/pick-product.ts";import {products} from "./packages/registry/index.ts";const l=products.map(x=>x.definition),at=(host,appDomain,q=l)=>p(q,{host,appDomain})?.id;console.log(at("x.test","x.test",[{...l[1],hosts:["{$APP_DOMAIN}"]},l[0]]),at("",""),at("sales",""),at("xn--mnchen-3ya.example","münchen.example"),at("wiglaf.example","https://wiglaf.example"))'`: `sales assistant sales undefined undefined`. With two on one host the first in the list wins without a word, but `packages/registry/products.test.ts` refuses such a pair in the gate. With `APP_DOMAIN` empty an empty host is the assistant's, so whoever reads the setting has to refuse an empty one. The last two open nothing.
- Products named `channels`, `new`, or both `a-1` and `a1`, `node --input-type=module -e 'import {render} from "./packages/registry/gen.ts";const e={blocks:[],actors:[],routes:[],channels:[]};for(const ids of [["channels"],["new"],["a-1","a1"]])console.log(render({...e,products:ids.map(id=>({id,path:`products/${id}.ts`}))}).split("\n").filter(l=>l.startsWith("import {")).join(" "))'`: `gen` writes a list with a name twice, or a word of the language as a name. That list can't be loaded, so the type check stops it. No planned product has such a name.
- `Manifest.ts` with a capital letter, `node --input-type=module -e 'import {mkdtempSync as t,mkdirSync as d,writeFileSync as w,rmSync as r} from "node:fs";import {tmpdir} from "node:os";import {collect} from "./packages/registry/gen.ts";const top=t(tmpdir()+"/f14-");d(top+"/packages/blocks/tasks",{recursive:true});w(top+"/packages/blocks/tasks/Manifest.ts","");console.log(process.platform,collect(top).blocks);r(top,{recursive:true})'`: listed on a Mac, whose disk ignores case. A disk that doesn't, as on Linux, has no such file, so the list would differ there.
- `packages/registry/products.test.ts` is narrower than the contract, `grep -n "home" contracts/protocol/block.ts packages/registry/products.test.ts`: `home` may also be an item's address (`Ref`), and that test wants a block. It matters for the first product that opens on an item.

## For others

- The list isn't in git, `git ls-files packages/registry/generated.ts`: nothing. In a new checkout the front door can't load until `pnpm gen` has run, so whatever starts the web app has to run it first.
- No door for the sales address, `grep -n "APP_DOMAIN} {" deploy/single/Caddyfile`: only the app's own domain and `www.`. On a server `sales.<domain>` reaches nothing, though SHP-4 wants the sales product on its own address. The file is F12's, and Q04 checks it.
