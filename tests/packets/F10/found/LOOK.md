# F10, a third look

The seven suites from the first look and `holds.test.ts` were run again and all pass (34 tests, no faults left): money rounding/negative zero/minor units, `fr-CA` clock separator, prototype keys and malformed `say()` inputs, missed and honest `wordFaults`, missed and honest `sentenceFaults`.

Then new probes ran against `packages/i18n` for digits, plurals, money edges, time zones and DST, missing words, language switching, malformed input, huge numbers, century month-end dates and the I18-1/I18-4 scanners. Eight new faults are filed, each run again and held against its rule in `SPEC.md`, and what held is in `holds-next.test.ts`.

Run `pnpm gen` before the whole folder. Without `packages/i18n/generated/words.json` the 36 error tests of I18-5 fail, and that is no fault of F10.

## Faults

- DAT-9: finite timestamps beyond `Date`'s range (`±8.64e15`) still reach `Intl.DateTimeFormat` and throw `RangeError: Invalid time value`, `pnpm exec vitest run tests/packets/F10/found/timestamp-overflow.test.ts`: `say()` crashes on `at: 9e15` and `at: -9e15` for both `{{at, day}}` and `{{at, hour}}` (`formatDay`/`clockParts` only guard `Number.isFinite`). A time in nanoseconds is enough, and it takes the whole line down.
- I18-4, the smallest one: small negative numbers print `-0` on screen, `pnpm exec vitest run tests/packets/F10/found/negative-zero-number.test.ts`: `Total {{n}}` with `n: -1e-7` or `-0.0001` renders `Total -0`; only exact `-0` is normalized in `formatNumber`. No rule names it, but the same fault was mended for money.
- I18-1, an honest line stopped: punctuation-only HTML entities are flagged as hardcoded text, `pnpm exec vitest run tests/packets/F10/found/word-faults-entities.test.ts`: `&nbsp;`, `&mdash;`, `&gt;`, `&hellip;` and `&times;` render no words but `wordFaults` reports `text in a component must come from a word file`.
- I18-1: visible text in JSX spread attributes, and children given by name, is missed, `pnpm exec vitest run tests/packets/F10/found/word-faults-spread.test.ts`: `<Button {...{ label: 'Send' }} />` and `<p {...{ children: 'Hello there' }} />` return `[]` because spread attrs are left as an unwalked JS range, and so does `<p children="Hello there" />`.
- I18-4: hand-made dates and hours in JSX without `+` or a backtick are missed, `pnpm exec vitest run tests/packets/F10/found/clock-by-hand-missed.test.ts`: `<time>{at.getHours()}:{at.getMinutes()}</time>` and `<p>{d.getDate()}</p>` return `[]` (`CLOCK_CALL` only fires when the line also has `` ` `` or `+`).
- I18-4: wrapped `t()` calls glued with `+` are missed, `pnpm exec vitest run tests/packets/F10/found/wrapped-sentence-join.test.ts`: `String(t('tasks.sent')) + ' ' + name`, `(t('tasks.sent')) + ' ' + name` and `t('tasks.sent').trim() + name` return `[]` because `+` is only checked when the call ends right before it.
- I18-4: formatting through Intl bypasses the scanner when destructured or split across lines, `pnpm exec vitest run tests/packets/F10/found/intl-bypass-missed.test.ts`: `const { NumberFormat } = Intl; new NumberFormat('en')` and `new Intl\n  .NumberFormat('en')` return `[]` because `INTL_CALL` matches only `Intl.\w+` on one line.
- I18-4: a dollar sign and space in a template amount is missed, `pnpm exec vitest run tests/packets/F10/found/money-template-space-missed.test.ts`: `` `$ ${d}` `` returns `[]`; `MONEY_TEMPLATE` only matches `$${`.

## What held

- Money edge cases, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "money edge"`: negative and tiny 3-decimal KWD, `0.005` USD rounding to `$0.01`, lowercase `usd` and unknown `ZZZ`, INR with `bn`/`en_US`/`ar`, and `1e308` USD never show `NaN`/`Infinity`.
- New York DST changes and odd-offset zones, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "New York DST"`: spring-forward `1:59 AM -> 3:00 AM`, fall-back `1:59 AM -> 1:00 AM`, and Kathmandu (`+5:45`), Chatham (`+12:45`) and St John's (`-3:30`) all show right.
- Locale clocks in German, Traditional Chinese, Arabic and Japanese, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "locale clock"`: the digits stay. With no hour words of their own, the day period stands where English puts it (`12:40 午後`, where Intl says `午後12:40`), so a new language needs the `hour` entries of `packages/i18n/words` too.
- Century month-end and extreme Date boundaries, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "non-leap century"`: March 1 2100 shown in New York is Feb 28, Feb 28 2100 in Kolkata rolls to `1 मार्च`, and valid `±8.64e15` timestamps format without `NaN`/`Invalid`.
- Language tags and plural edges, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "reader language tags"`: `hi-IN`, uppercase `EN`, underscore `hi_IN`, unknown `fr`, malformed `xx_ZZ_!!`, empty and `und` all resolve to the right words; Hindi `-0.5` picks the `one` form, and an `Infinity` count does not leak `NaN`/`Infinity`.
- A name that looks like a place or a pattern, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "leaves a name alone"`: `{{total}} $& $1 <b>` comes out as it was written.
- Malformed runtime values stay safe, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "malformed runtime"`: prototype-named error code/cap, missing/null/array/bigint values and an invalid `UTC+5` zone return text without crashing.
- Scanner rules that already hold, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "scanners right"`: missing keys in either language, a missing Hindi plural form, a number where one language has words, non-object word files, JSX comments, regex/string literals mentioning JSX, visible `aria-label` and hand-joined UI lists all behave.

## Seen, and no rule asks for it

- An entry that is a number or a list in every language, such as `{"hello": ["Send"]}`, is dropped by `pnpm gen` and no scanner says so; the screen would show the entry's name. In one language only, `sentenceFaults` reports it as missing. I18-1 and I18-4 name no such check, so there is no failing test.
