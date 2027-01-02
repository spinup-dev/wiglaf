# registry

The one list of what exists: blocks, actors, routes and products. **Nobody edits the list by hand.** It is read from the folders and written by `pnpm gen` into `generated.ts`, which `index.ts` re-exports.

| Kind | Folder | Marker |
| --- | --- | --- |
| Block | `packages/blocks/<id>/` | `manifest.ts` |
| Actor | `services/actors/src/<kind>/` | `index.ts` |
| Route | `services/gateway/src/routes/<name>/` | `index.ts` |
| Product | `products/<id>.ts` | the file itself |

```ts
import { blocks, products, actors, routes } from '@app/registry';
```

- Each entry is `{ id, path }`: the folder or file name, and the marker file it was found in.
- Add a folder (or a product file), then run `pnpm gen`. `pnpm gen --check` fails until the made file is new again.
- `gen.ts` is the maker the gen tool calls. It scans the tree with `node:fs` and imports nothing from the folders it lists, so making the registry never runs a block or a product.
- The product lists themselves live in `products/` at the repo root; this package only records where they are.
