# F06, a second look

What was tried on the picture check and the movement check of the web, without a browser where that was possible. Each fault has its test beside this file, and the top of that test names the file and the line. What held is in `holds.test.ts`.

## Faults

- Another ground under much of a page, painted into the pictures of the mockups: `pnpm exec vitest run tests/packets/F06/found/grounds.test.ts`. Up to 64% of the picture is another color, and the check says nothing. Found when the color is as far away as the letters are.
- An icon that nobody drew, and one of twice the size: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t icon`. Neither is found. Only a missing icon is.
- Words that stand in a field: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t field`. Nobody measures them: they are counted among the words and never among the things, and the change passes.
- A color that runs from one to another: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t coral`. It counts as a picture, so none of its colors is compared, and a grey button painted coral passes.
- Parts of a group with a name that ends in no number: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t group`. Any name that begins with "bar" counts as one of the group, and only a name ending in a number is looked at, so `bar-0`, `bar-first` and `barchart` are all passed over.
- Colors that never change or are nearly see-through: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t color`. A fill that stays at the color it began at passes in both themes, and one that is 92% see-through passes too.
- A part that also moves where the drawing stands still: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t slides`. `play.mjs` says nothing of x, so the part may slide in from 200 px away and still pass.
- The pointer leaving the left bar: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t "pointer leaves"`. The bar stands in the corner from 0,0 on, so the pointer never leaves it and the honest movement "bar-folds" cannot pass.
- A row of the table that begins with Page: `pnpm exec vitest run tests/packets/F06/found/tables.test.ts`. `rowsOf` takes it for the head and leaves it out, so it names no nearest screen and a page it should name is called missing.

## What held

- All 42 movements of the web, right and wrong without a browser: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t "every movement"`. Every movement played as drawn passes in both themes, and the four planted faults are caught wherever the moments of `shots` show them. A few moments don't show a plant: wrong side on page-change, answer-comes, window-updates, code-comes, menu and tip; a jump at the end on faces; 60 ms late on keyboard-focus. Those moments are in `design/motion.json`, which no packet may change. Asked.
- Every picture, part and movement the score waits for is made by the check, and no other: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t "every picture"`. More than 200 names, the same as the rules ask for.
- Every coral button painted on a mockup, apart from the website and the sign-in page, is a yes: `pnpm exec vitest run tests/packets/F06/found/holds.test.ts -t coral`. More than five found, all of them yes.

## Needs a browser

`seen.spec.ts` holds the cases that only a real browser shows: a half see-through button, words under a lid, words in a field, sr-only text and the input behind a check, the frame of LiveCall, a coral button with a gradient or a box inside it, corners of a ring, longer words in a chip, a cut field and a scrolling box, and the held clock (reversed and replayed animations, paused and delayed CSS, an infinite loop, ten timers, a hidden page, the pointer leaving the bar). Not seen yet: this machine has no Chromium. `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen` runs it in CI.
