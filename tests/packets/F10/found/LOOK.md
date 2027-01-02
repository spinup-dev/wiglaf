# F10, a third look

The seven suites from the first look and `holds.test.ts` were run again and all pass (34 tests, no faults left): money rounding/negative zero/minor units, `fr-CA` clock separator, prototype keys and malformed `say()` inputs, missed and honest `wordFaults`, missed and honest `sentenceFaults`.

Then new probes ran against `packages/i18n` for digits, plurals, money edges, time zones and DST, missing words, language switching, malformed input, huge numbers, century month-end dates and the I18-1/I18-4 scanners. Nine new faults are filed, and what held is in `holds-next.test.ts`.

## Faults

- Finite timestamps beyond `Date`'s range (`±8.64e15`) still reach `Intl.DateTimeFormat` and throw `RangeError: Invalid time value`, `pnpm exec vitest run tests/packets/F10/found/timestamp-overflow.test.ts`: `say()` crashes on `at: 9e15` and `at: -9e15` for both `{{at, day}}` and `{{at, hour}}` (`formatDay`/`clockParts` only guard `Number.isFinite`).
- Small negative numbers print `-0` on screen, `pnpm exec vitest run tests/packets/F10/found/negative-zero-number.test.ts`: `Total {{n}}` with `n: -1e-7` or `-0.0001` renders `Total -0`; only exact `-0` is normalized in `formatNumber`.
- Non-string leaves in word files pass the scanner silently, `pnpm exec vitest run tests/packets/F10/found/word-file-values.test.ts`: `{"hello": 42}` and `{"hello": ["Send"]}` are dropped by `flatten` and both `wordFaults` and `sentenceFaults` return `[]` instead of a `path:line` fault.
- Punctuation-only HTML entities are flagged as hardcoded text, `pnpm exec vitest run tests/packets/F10/found/word-faults-entities.test.ts`: `&nbsp;`, `&mdash;`, `&gt;`, `&hellip;` and `&times;` render no words but `wordFaults` reports `text in a component must come from a word file`.
- Visible text inside JSX spread object attributes is missed, `pnpm exec vitest run tests/packets/F10/found/word-faults-spread.test.ts`: `<Button {...{ label: 'Send' }} />` and `<p {...{ children: 'Hello there' }} />` return `[]` because spread attrs are left as an unwalked JS range.
- Hand-made dates and hours in JSX without `+` or a backtick are missed, `pnpm exec vitest run tests/packets/F10/found/clock-by-hand-missed.test.ts`: `<time>{at.getHours()}:{at.getMinutes()}</time>` and `<p>{d.getDate()}</p>` return `[]` (`CLOCK_CALL` only fires when the line also has `` ` `` or `+`).
- Wrapped `t()` calls glued with `+` are missed, `pnpm exec vitest run tests/packets/F10/found/wrapped-sentence-join.test.ts`: `String(t('tasks.sent')) + ' ' + name`, `(t('tasks.sent')) + ' ' + name` and `t('tasks.sent').trim() + name` return `[]` because `+` is only checked when the call ends right before it.
- Formatting through Intl bypasses the scanner when destructured or split across lines, `pnpm exec vitest run tests/packets/F10/found/intl-bypass-missed.test.ts`: `const { NumberFormat } = Intl; new NumberFormat('en')` and `new Intl\n  .NumberFormat('en')` return `[]` because `INTL_CALL` matches only `Intl.\w+` on one line.
- A dollar sign and space in a template amount is missed, `pnpm exec vitest run tests/packets/F10/found/money-template-space-missed.test.ts`: `` `$ ${d}` `` returns `[]`; `MONEY_TEMPLATE` only matches `$${`.

## What held

- Money edge cases, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "money edge"`: negative and tiny 3-decimal KWD, `0.005` USD rounding to `$0.01`, lowercase `usd` and unknown `ZZZ`, INR with `bn`/`en_US`/`ar`, and `1e308` USD never show `NaN`/`Infinity`.
- New York DST changes and odd-offset zones, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "New York DST"`: spring-forward `1:59 AM -> 3:00 AM`, fall-back `1:59 AM -> 1:00 AM`, and Kathmandu (`+5:45`), Chatham (`+12:45`) and St John's (`-3:30`) all show right.
- Locale clocks in German, Traditional Chinese, Arabic and Japanese, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "locale clock"`: digits and day periods stay (`4:40 AM`, `11:40 上午`, `9:10 ص`, `12:40 午後`).
- Century month-end and extreme Date boundaries, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "non-leap century"`: March 1 2100 shown in New York is Feb 28, Feb 28 2100 in Kolkata rolls to `1 मार्च`, and valid `±8.64e15` timestamps format without `NaN`/`Invalid`.
- Language tags and plural edges, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "reader language tags"`: `hi-IN`, uppercase `EN`, underscore `hi_IN`, unknown `fr`, malformed `xx_ZZ_!!`, empty and `und` all resolve to the right words; Hindi `-0.5` picks the `one` form, and an `Infinity` count does not leak `NaN`/`Infinity`.
- Malformed runtime values stay safe, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "malformed runtime"`: prototype-named error code/cap, missing/null/array/bigint values and an invalid `UTC+5` zone return text without crashing.
- Scanner rules that already hold, `pnpm exec vitest run tests/packets/F10/found/holds-next.test.ts -t "scanners right"`: missing keys in either language, a missing Hindi plural form, non-object word files, JSX comments, regex/string literals mentioning JSX, visible `aria-label` and hand-joined UI lists all behave.
