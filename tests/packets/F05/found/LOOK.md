# F05, a second look

Thirteen things tried. What held is in `holds.test.ts`, so it can be run again.

## Faults

- Dark picked by hand on a light computer, and the other way round: `pnpm exec vitest run tests/packets/F05/found/dark-by-hand.test.ts`. The colors follow `data-theme`. Classes with `dark:` don't: Tailwind hangs them on the computer's setting. `look.mjs` shows two names, so `dark:`, on Sheet, Helpers, Settings, RecordsBoard, Extension and three screens of the phone.
- A class that moves and names no time: `pnpm exec vitest run tests/packets/F05/found/own-curve.test.ts`. `transition-colors` alone runs 150 ms on Tailwind's own cubic-bezier(0.4, 0, 0.2, 1), and no search finds it.
- Hindi in an English page, English in a Hindi one, and Hindi on the phone: `pnpm exec vitest run tests/packets/F05/found/hindi.test.ts`. A Hindi name marked inside an English title inherits its tight letters and low lines. `phone.css` has nothing for Hindi. English in a Hindi page only gets higher lines and looser titles, which is no fault.
- The phone's classes beside the README and the drawings: `pnpm exec vitest run tests/packets/F05/found/phone.test.ts`. No `shadow-rest` or `shadow-lift`, and `bg-red-500`, `text-2xl` and `rounded-3xl` work there. Uniwind isn't installed yet, so this is Tailwind with its two themes named.
- Code that `design.ts` might miss: `pnpm exec vitest run tests/packets/F05/found/missed.test.ts`. Twelve planted lines pass. The worst: `'image/*'` in a string opens a comment, and everything up to the next end of one is hidden from all four searches. A `transition:` that goes on over several lines passes too.
- Right code that `design.ts` might refuse: `pnpm exec vitest run tests/packets/F05/found/refused.test.ts`. Five are refused, one of them the example in the README of `packages/brand`. And there's no way to write the line of 1.5 px around what's picked, or the two widths where the page changes.

## What held

- Each name of `tokens.json` as a class, in six kinds: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "each name"`. All are there.
- Dark by hand against dark by the computer, name by name: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "the theme"`. The same, and a light `data-theme` on a dark computer stays light, since `:root:not([data-theme])` lets go.
- `transition()` against `play.mjs` at every shot of all 48 movements: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "play.mjs"`. They agree when parts are numbered in the order of the page. On the drawing of `live-forms` they aren't (part0, part3, part1), and there the two are up to 80 ms apart. Asked.
- The classes of ten screens, compiled: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "ten screens"`. All are there but those below zero: `look.mjs` prints `ms--6`, and Tailwind writes `-ms-6`. `build/` isn't F05's. Asked.
- Every trade, mood, look, size and theme as SVG: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "drawing"`. Whole, and each url() has its id. All 36 files of `design/brand/helper-*` can be drawn exactly, mouth included.
- The icon of each of the 99 meanings: `pnpm exec vitest run tests/packets/F05/found/holds.test.ts -t "meaning"`. Each draws on the web, and the phone takes the same file of its own package. The phone's weren't drawn: react-native-svg isn't installed.
- Less motion: `grep -A6 "prefers-reduced-motion" packages/tokens/web.css`. Every movement in CSS stops, at its last state. Movement from code is F07's and F08's (MOV-4, MOV-5).
