# registry

The one list of what exists. **Nobody edits it.** `pnpm gen` reads the folders and writes `generated.ts`, which is never committed on a job's branch.

| List | Found as | But not |
| --- | --- | --- |
| `blocks` | `packages/blocks/<id>/manifest.ts` | |
| `actors` | `services/actors/src/<kind>/index.ts` | |
| `routes` | `services/gateway/src/routes/<name>/index.ts`, or `<name>.ts` | `routes/index.ts` |
| `channels` | `services/gateway/src/channels/<app>/index.ts` | `core`, which they share |
| `products` | `products/<id>.ts` | |

```ts
import { blocks, pickProduct, products } from '@app/registry';

blocks;                                                         // [{ id, path }]
const lists = products.map((product) => product.definition);
pickProduct(lists, { host: 'sales.example.com', appDomain });   // the sales product, or undefined
```

- Add the folder or the file, then run `pnpm gen`. `pnpm gen --check` fails until you do.
- Blocks, actors, routes and channels are listed by id and path only. Importing them here would close a circle, since an agent reads this list too.
- A product is plain data, so its whole list comes along.

## A product

`products/<id>.ts` exports one `ProductDefinition`, named after the file: `team-space.ts` exports `teamSpace`.

- `hosts` holds `{$APP_DOMAIN}` in place of the domain, since that's a setting. `www.` belongs to the website.
- `blocks` names every block it has, also one that isn't built yet. Show those that are in `blocks` too. So the packet that builds a block never touches a product.
- `pinned` ones stand in the left bar until the person changes it.
