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

## Recheck after the builder's fixes

The findings above describe the first pass. All 34 earlier tests passed with `pnpm exec vitest run tests/packets/F05/found` before adding the three cases below.

- A negative part number, `pnpm exec vitest run tests/packets/F05/found/second-pass.test.ts -t negative`: the player ignores part-1, but transition gives it part1's 120 ms delay.
- Two drawings of the same helper, `pnpm exec vitest run tests/packets/F05/found/second-pass.test.ts -t shield`: changing the first sign's fill also changes the next drawing.
- A gradient with two dollar signs in its id, `pnpm exec vitest run tests/packets/F05/found/second-pass.test.ts -t gradient`: the reference loses one dollar sign, so the helmet loses its fill.

### Checks that held

Run the block below from the repo root to repeat these checks. Chromium uses the installed font files and Tailwind output.

- Stale copies, `Object.entries(make()).filter(([p,s]) => textOf(p)!==s)`: all six match byte for byte.
- Mail without CSS, `Object.values(email).filter(x=>typeof x==='string')`: all seven colors are plain hex values.
- Conjunct and Hindi digits, `CSS.getPlatformFontsForNode`: Chromium used the bundled Noto Sans Devanagari SemiBold and Geist for spaces.
- Regional language inside a tight title, `getComputedStyle(document.querySelector('span'))`: hi-IN gets 42 px lines for 28 px text and normal spacing.
- Alpha on a dark system, `getComputedStyle(document.querySelector('p')).backgroundColor`: scrim keeps 0.66 alpha.
- Negative logical margin, `getComputedStyle(document.querySelector('p')).marginInlineStart`: -ms-6 gives -6 px.
- Default and explicit transition, `getComputedStyle(e).transitionTimingFunction`: 90 ms on press and 180 ms on arrive, with the expected control points.
- Light island on a dark system, `getComputedStyle(document.querySelector('b')).backgroundColor`: light fill stays rgb(233, 235, 240).

```sh
cd tests && node --input-type=module <<'JS'
import { chromium } from '@playwright/test'
import { classesOf, textOf } from './packets/F05/found/made.ts'
import { readFileSync } from 'node:fs'
import { make } from '../packages/tokens/gen.ts'
import { email } from '@app/tokens'
console.log('stale', Object.entries(make()).filter(([p,s]) => textOf(p)!==s).map(([p])=>p))
console.log('mail', Object.values(email).filter(x=>typeof x==='string'))
const browser = await chromium.launch()
const page = await browser.newPage({colorScheme:'dark'})
const css = await classesOf('web', ['font-sans','text-h1','leading-110','bg-scrim','transition-colors','time-page','ease-arrive','-ms-6','bg-fill','dark:bg-panel'])
const fonts = textOf('packages/tokens/fonts.css').replace(/url\('(.+?)'\)/g, (_,p)=>'url(data:font/woff2;base64,'+readFileSync('../packages/tokens/'+p,'base64')+')')
await page.setContent('<style>'+fonts+css+'</style><div class="font-sans text-h1 leading-110"><span lang="hi-IN">क्ष हिन्दी १२३</span></div><p class="bg-scrim transition-colors -ms-6"></p><p class="transition-colors time-page ease-arrive"></p><aside data-theme="light"><b class="bg-fill dark:bg-panel"></b></aside>')
await page.evaluate(()=>document.fonts.ready.then(()=>true))
const c = await page.context().newCDPSession(page)
await c.send('DOM.enable')
await c.send('CSS.enable')
const {root} = await c.send('DOM.getDocument')
const {nodeId} = await c.send('DOM.querySelector',{nodeId:root.nodeId,selector:'span'})
console.log(await c.send('CSS.getPlatformFontsForNode',{nodeId}))
console.log(await page.evaluate(()=>Array.from(document.querySelectorAll('span,p,b'), e=>{
  const s=getComputedStyle(e)
  return [s.fontSize,s.lineHeight,s.letterSpacing,s.backgroundColor,s.transitionDuration,s.transitionTimingFunction,s.marginInlineStart]
})))
await browser.close()
JS
```

### Outside this packet

- Repo-wide name check, `pnpm exec vitest run tests/packets/F05/STK-4.test.ts`: the existing test flags the English spend-limit message in packages/i18n/words/en.json:42 and the temporary directory prefix in tools/repo/secrets.ts:35. Their owners need to address them.

## Second look, third pass

The three faults mended by the builder's last commits now pass, and the earlier suite passes again:
`pnpm exec vitest run tests/packets/F05/found/dark-by-hand.test.ts tests/packets/F05/found/hindi.test.ts tests/packets/F05/found/own-curve.test.ts tests/packets/F05/found/phone.test.ts tests/packets/F05/found/missed.test.ts tests/packets/F05/found/refused.test.ts tests/packets/F05/found/holds.test.ts tests/packets/F05/found/second-pass.test.ts` gave 37 passed of 37.

New things tried, in `third-pass.test.ts`:

- Tailwind's own letter spacing, line heights and container widths on the web, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "switched off on the web"`: `tracking-tight`, `tracking-wide`, `tracking-widest`, `leading-tight`, `leading-snug`, `leading-relaxed`, `leading-loose`, `max-w-md` and `w-lg` all compile. In Chromium, `tracking-tight` gave Hindi -0.4 px and `leading-tight` gave a 16 px letter 20 px lines, though tokens say 0 and at least 1.5.
- The same classes on the phone, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "switched off on the phone"`: all nine compile there too.
- The phone's Hindi font, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "Noto font"`: `phone.css` sets `--font-sans: 'Geist'` only and has no `font-indic`, so the compiled phone CSS has no Noto Sans Devanagari, though the PhoneHindi mockup uses `Geist, 'Noto Sans Devanagari'`.
- The tokens README's export names, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "tokens README"`: it promises `themes`, `hues` and `sizes` from `@app/tokens`, but `hues` is not exported.
- The brand README's figure example, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "figure example"`: it calls `figure` without `theme`, which `Figure` requires.
- Every figure in the app screens against `figure()`, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "every figure drawn"`: 306 figures in web and phone, dark and light, match shape for shape. PhoneLock's system card is the one exception and is left out.
- Every figure keeps its shapes to itself, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "keeps its shapes"`: mutating every shape of one drawing across all trades, themes, moods and shut eyes leaves the next drawing unchanged.
- Every icon import exists in its MingCute package, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "icon import"`: all 97 resolve under both `@mingcute/react` and `@mingcute/react-native`.
- The phone compiles the classes of the parts, `pnpm exec vitest run tests/packets/F05/found/third-pass.test.ts -t "phone compiles"`: the 11 representative classes, including shadows, `border-s-picked` and `focus-ring`, all compile.
- Motion at a much finer sweep than the shots, a script of `transition()` against `design/motion/play.mjs` every 7 ms from -600 to 3500 on all numeric tracks: 200,998 values checked, 0 differences.
