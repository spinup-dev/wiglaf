# F06, a second look

What was tried on the picture check and the movement check of the web. Each fault has its failing test beside this file, and the top of that test names the file or line it breaks. What held is at the end and in `holds.test.ts` and `seen.spec.ts`. Commands run from the repo root.

## Faults found without a browser

- Another ground under much of a page, painted into the pictures of the mockups: `pnpm exec vitest run tests/packets/F06/found/grounds.test.ts`. Up to 64% of the picture is another color, and the check says nothing. Found when the color is as far away as the letters are.
- An icon that nobody drew, and one of twice the size: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t icon`. Neither is found. Only a missing icon is.
- Words that stand in a field: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t field`. Nobody measures them: they are counted among the words and never among the things, and the change passes.
- A color that runs from one to another: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t coral`. It counts as a picture, so none of its colors is compared, and a grey button painted coral passes.
- Parts of a group with a name that ends in no number: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t group`. Any name that begins with "bar" counts as one of the group, and only a name ending in a number is looked at, so `bar-0`, `bar-first` and `barchart` are all passed over.
- Colors that never change or are nearly see-through: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t color`. A fill that stays at the color it began at passes in both themes, and one that is 92% see-through passes too.
- A part that also moves where the drawing stands still: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t slides`. `play.mjs` says nothing of x, so the part may slide in from 200 px away and still pass.
- The pointer leaving the left bar: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t "pointer leaves"`. The bar stands in the corner from 0,0 on, so the pointer never leaves it and the honest movement "bar-folds" cannot pass.
- A row of the table that begins with Page: `pnpm exec vitest run tests/packets/F06/found/tables.test.ts`. `rowsOf` takes it for the head and leaves it out, so it names no nearest screen and a page it should name is called missing.

## Faults found in a real browser

Each command below runs one failing test in `missed.test.ts`, which starts Chromium itself.

- A button that is half see-through, as if it were switched off: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "half see-through"`. No fault is named: opacity is not read and the few pixels it changes stay under the pixel limit.
- Words under a lid of the button's own color: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "lie under a box"`. No fault is named: the words are still read from the DOM though nobody can see them.
- Words of a field in coral and 20 px: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "words of a field in coral"`. No fault is named: the words of an input are counted but never measured.
- A sentence that only a screen reader says: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "screen reader says"`. It is flagged as `these words aren't drawn`, though it is clipped to a pixel and should pass.
- A check with the input behind it: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "input behind"`. It is flagged as `these words aren't drawn: on`: the hidden checkbox's value is counted as a word, though it should pass.
- A live screen's folded bar: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "folded bar"`. `frameOf` returns no frame for LiveCall (`the frame of LiveCall has no bar`) because it looks only for `sidebar`, never the live `rail`.
- A second coral button whose color runs from coral to coral: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "runs from coral"`. No fault is named: `painted` counts only a solid `backgroundColor`, not a gradient.
- A second coral button whose color is on a box inside it: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "box inside it"`. No fault is named: `painted` looks at the button's own background, not its children's.
- A corner of 9 px on a box whose line is a ring: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "line is a ring"`. No fault is named: `corners` skips a box whose only surface is a `box-shadow` ring, as Tailwind's `ring-1` makes it.
- Longer words that go on below a chip of one height: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "below a chip"`. No fault is named: the words wrap downward out of the chip, and only side overflow is checked.
- Longer words cut by the box around theirs: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "cut by the box"`. No fault is named: clipping by an ancestor with `overflow: hidden` is not seen.
- A longer hint that has no room in its field: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "hint that has no room"`. No fault is named: `stretch` lengthens text nodes, never an input's placeholder or value.
- An animation that is turned round: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "turned round"`. The held clock says `at 440 ms it's 0, should be 0.5`: `reverse()` runs from the wrong end.
- An animation that is played a second time: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "played a second time"`. The held clock says `at 440 ms it's 1, should be 0.5`: replay stays finished.
- An animation that the page holds still: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "holds still"`. The held clock says `at 140 ms it's 0.5, should be 0`: a CSS `paused` animation is advanced anyway.
- A new page that stands in something nobody can see: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "nobody can see"`. No fault is named: `measure.moving` reads a child's own opacity and `checkVisibility()` without its parent's opacity 0.
- The left bar hears that the pointer leaves it: `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "pointer leaves"`. It says `the last thing the bar saw is that the pointer came`: `leave` moves the pointer to 0,0, still on the bar, though it should pass.

## What held

- All 42 movements of the web, right and wrong without a browser: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t "every movement"`. Every movement played as drawn passes in both themes, and the four planted faults are caught wherever the moments of `shots` show them. A few moments don't show a plant: wrong side on page-change, answer-comes, window-updates, code-comes, menu and tip; a jump at the end on faces; 60 ms late on keyboard-focus. Those moments are in `design/motion.json`, which no packet may change. Asked.
- Every picture, part and movement the score waits for is made by the check, and no other: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t "every picture"`. More than 200 names, the same as the rules ask for.
- Every coral button painted on a mockup, apart from the website and the sign-in page, is a yes: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t coral`. More than five found, all of them yes.
- Five browser cases hold: `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen`. The words of a field as drawn pass, longer words in a button that grows in a sideways-scrolling box pass, and the held clock passes a CSS animation that waits 60 ms, one that loops into its third round, and ten chained timers.
- On this Mac, `tools/gate/later.ts` looks for Chromium in `~/.cache/ms-playwright` and skips the picture stage unless `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright"` is set. With it set, the packet's other browser checks pass.

## Recheck after the repairs

Before adding the cases below, `pnpm exec vitest run tests/packets/F06/found` passed all 85 tests, including all 17 in missed.test.ts. The five controls in `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen` also passed. The findings above are historical. Each missed item below now has its failing test: the three movement and pixel ones in `edges.test.ts`, and the submit input and two-row button in `missed.test.ts` through `SECOND_LOOK` in `cases.ts`.

- Swap the Tasks button font, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t monospace`: caught.
- Move that button 7 px, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t translateX`: caught.
- Repaint it, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t background`: caught.
- Compare light Tasks with dark Tasks, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "opposite theme"`: caught.
- Add a coral submit input beside Main's yes, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "input type submit"`: missed. APV-5 counts only one button.
- Put the two words of a flex button in separate spans, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "separate rows"`: missed. Chromium shows one row before stretching and two after. I18-6 looks at each span alone.
- Finish page-change 2 px low, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "exactly two"`: accepted as allowed.
- Finish 2.25 px low, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "just beyond"`: caught.
- Finish at opacity 0.95, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "exactly five"`: wrongly rejected. Subtracting from 1 rounds just above the MOV-2 limit.
- Finish at opacity 0.94, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "six percent"`: caught.
- Leave the old page at opacity 0.08, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "eight percent"`: missed. MOV-2 allows 0.05 and the check accepts anything below 0.11 here.
- Change 16 solid pixels of a 24 by 24 part, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "24 px"`: missed. VIS-1 allows 1.5%, but the 24-pixel exemption lets 2.78% through.
- Repeat in a 40 by 40 part, `pnpm exec vitest run tests/packets/F06/found/edges.test.ts -t "40 px"`: accepted at 1% as allowed.

## A third look

The twelve faults above and below each have a failing test beside this file; the three cases below that held have a passing test in `seen.spec.ts`.

- Put a gradient lid of the button's own color over its words, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "runs from its color to its color"`: missed. `covered` in measure.js looks only at a layer's solid `background-color`, not its `background-image`, so the words are still read and the pixels hide under 1.5%.
- Make a named box half see-through through an ancestor, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "ancestor is half see-through"`: missed. `boxOf` reads only the box's own `opacity` and `groundOf` ignores its ancestors' opacity, so a small box passes both the look and the pixels.
- Make a named box half see-through with `filter: opacity(0.5)`, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "only see-through is a filter"`: missed. Neither `opacity` nor the ground reads a filter.
- Cut a longer hint in a password field, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "password field"`: missed. `fieldsOf` leaves out `input[type="password"]`, so its words are neither counted nor stretched.
- Cut a longer word in an `input type="submit"`, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "submit input that have no room"`: missed. `stretch` never changes a submit input's `value`, and native button words are not measured.
- Paint a moving part 1 of 255 solid, `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t "1 of 255"`: missed. `alphaOf` treats the measured alpha value `1` as fully opaque, so `rgba(255,255,255,0.004)` passes where white is drawn.
- Pause a Web Animation at 140 ms, `pnpm exec vitest run tests/packets/F06/found/missed.test.ts -t "page pauses stands still"`: missed. The held clock keeps advancing a paused animation, from 0.5 to 1 by 240 ms.
- A CSS transition that starts when a style changes, `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen -g "transition in CSS"`: holds at 0.5 at 140 ms and 1 at 240 ms.
- A CSS animation with `animation-direction: reverse`, `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen -g "runs backwards"`: holds at 0.5 halfway and 0 at the end.
- A CSS animation with a negative delay of 100 ms, `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen -g "begins 100 ms in"`: holds, starting 0.5 full and ending at 140 ms.
