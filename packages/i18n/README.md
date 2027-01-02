# i18n

Words, dates, money and the clock for whoever is reading. Every word on a screen comes from a package's `words/<language>.json`, collected by `pnpm gen`.

```ts
import { say, sayError } from '@app/i18n';

say({ say: 'tasks.added', with: { count: 3, at: { at } } }, { language: 'en', timeZone: 'Asia/Kolkata' });
sayError({ code: 'NOT_FOUND', detail: '' }, reader);
```

- `say(line, reader)` draws a `Line` from `contracts/protocol/ids.ts`. A plain string stays as written.
- An entry is named by its package folder first: `tasks.added` comes from `packages/blocks/tasks/words/en.json`.
- Places are `{{name}}`. A time says which part shows: `{{at, day}}` or `{{at, hour}}`. Counts use `added_one`, `added_other`, and every form the language needs.
- A new language is a line in `LANGUAGES` and a `words/<language>.json` in each package. A missing word comes in English.
- `@app/i18n/rules` checks source files for words in components, joined sentences, hand-made dates and missing forms. Apps never load it.
- Those checks read tokens and JSX, and follow a value outward through brackets, calls, choices and templates. They don't follow it through a variable. A new spelling goes into `rules/spellings.test.ts`.
