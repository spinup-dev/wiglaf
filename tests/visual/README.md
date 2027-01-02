# The picture check

Compares what we built with `design/`: screens, parts in every state, and movements. SPEC.md 16.3 has the limits.

| You want | Do |
| --- | --- |
| Your packet checked | `PACKET=F22 npx playwright test -c tests/visual/playwright.config.ts`. `pnpm gate F22-build` does it too |
| One of them | The same, with `-g PART-Button-web` at the end |
| To see yours while you work | `npx vite -c tests/visual/stage/vite.config.ts`, which says its address (each checkout has a port of its own), then in the browser's console `stage.part('Button', 'yes.rest')`, `stage.theme('light')` or `stage.screen('Tasks', '')` |
| To know why it failed | `test-results/pictures/`: the drawing, yours, and where they differ |

**How yours gets here.** Your folder has a `drawn.tsx` with `export const drawn: Drawn<ComponentType>` (`contracts/protocol/drawn.ts`). The stage finds it by itself. It shows the real thing with made-up data, never a copy of the drawing.

- `stage/` is the page that shows them. `page/` runs inside a page and reads what's drawn there: `measure.js` boxes, colors, corners and words, `rules.js` what holds for every page, `hold.js` stops the clock. `lib/` compares.
- Time stands still in the movement check, and nothing that begins between two moments moves before the next one, so 140 ms is 140 ms on a slow machine too. CSS, Web Animations, Motion, timers and frames all follow the held clock. So does what a page sets itself: an animation's `startTime` and `currentTime` are moments of the held clock, and so is `document.timeline.currentTime`.
- The words of a field are read by a copy of them, set where its line and padding end. Not seen by it: the room that a `search` or `number` field keeps for its own button, which moves words set from the right.
- `page/*.spec.ts` tries these two files by themselves. It runs with `PACKET=F06`, not with yours.
- A hover, a press and a focus are done with a real pointer and keyboard.
- Its browser comes with `npx playwright install chromium`. CI has it.
