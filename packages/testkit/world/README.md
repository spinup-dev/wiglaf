# The world of Lantern Events

Lantern Events as data, made from `design/story.json`, and the same bytes each time.

```ts
import { makeLanternWorld, queryWorld } from '../../testkit/world/index.ts';

const world = makeLanternWorld({ at: Date.parse('2027-01-05T09:35:00+05:30'), as: 'Dev' });   // left out: 9:10, Meera
queryWorld(world, { command: 'tasks.list', args: { show: 'now' } });                          // any command that only looks
```

- **At one minute.** What hasn't happened yet isn't there. A yes counts from the minute after it, so a card is still waiting
  in the minute the story gives its yes.
- **As one person.** Mail, calendar, chat, memory, log, schedule and the tasks without a helper are Meera's. Nobody else has any.
- **`items`** has a plain `CardModel` for every address, for the places that another block will fill.
- **`phones`** are numbers nobody can have. The story has none.
- **The nine recorded screens** are in `tests/fixtures/screens/`. Their data comes from this world alone.
- **`mockupFaults`** lists what a mockup says and the story doesn't, and the words of the story no contract has a field for
  (`check/story-homes.ts`). A single capital word that opens a sentence isn't judged: it may be any word.
- **It opens in a browser.** `gen.ts` puts the story and the hash of each file's versions in `generated.ts`, so run `pnpm gen`
  first, and again when `design/story.json` changes. `browser.test.ts` fails on anything that only Node has.
- Something new in the story? Add it to `story.ts`, and to the file of `make/` that it belongs to.
