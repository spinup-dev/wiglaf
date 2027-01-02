# The world of Lantern Events

Lantern Events as data, made from `design/story.json`, and the same bytes each time.

```ts
import { makeLanternWorld, queryWorld } from '../../testkit/world/index.ts';

const world = makeLanternWorld({ at: Date.parse('2027-01-05T09:35:00+05:30'), as: 'Dev' });   // left out: 9:10, Meera
queryWorld(world, { command: 'tasks.list', args: { show: 'now' } });                          // any command that only looks
```

- **At one minute.** What hasn't happened yet isn't there. A yes counts from the minute after it, so a card is still waiting
  in the minute the story gives its yes.
- **As one person.** `make/whole.ts` makes everything, each thing with whose it is, and `lookAs()` in `whose.ts` is the one
  way out of it. It leaves out what the person may not see, and its id wherever that stands. A new list goes into `Whole`, which
  asks whose it is. Mail, calendar, chat, memory, log, schedule, contacts and tasks are Meera's. Dev has the fix he reviews.
- **From outside.** `null` and Kabir see what the invitation tells. Anyone else has just come, to an empty workspace of their own.
- **`moreRuns`** is how many helpers work on things that this person can't open.
- **No right, no answer.** `queryWorld` says "There is no billing.get for Dev in this world", like for a thing that isn't there.
  `ANSWERED` are the commands that everyone at Lantern may ask, and `ALL_ANSWERED` has those with a right too.
- **`items`** has a plain `CardModel` for every address, for the places that another block will fill.
- **`phones`** are numbers nobody can have. The story has none.
- **The nine recorded screens** are in `tests/fixtures/screens/`. Their data comes from this world alone.
- **`mockupFaults`** lists what a mockup says and the story doesn't, and the words of the story no contract has a field for
  (`check/story-homes.ts`). A single capital word that opens a sentence isn't judged: it may be any word.
- **It opens in a browser.** `gen.ts` puts the story and the hash of each file's versions in `generated.ts`, so run `pnpm gen`
  first, and again when `design/story.json` changes. `browser.test.ts` fails on anything that only Node has.
- Something new in the story? Add it to `story.ts`, and to the file of `make/` that it belongs to.
