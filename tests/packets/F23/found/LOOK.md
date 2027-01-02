# F23, a second look

Tried to break the web surfaces in `packages/ui-web/surfaces` with odd props, empty and long content,
keyboard only, timers, gestures and the part drawings. Every fault below has a failing test beside
this file; what held is in `holds.test.ts`.

## Faults

- Disabled Row has no dimming of its own when rendered directly (the drawn sample hides it with an outer wrapper), `pnpm exec vitest run tests/packets/F23/found/disabled-row.test.ts`: both normal and small `Row isDisabled` render no `opacity-50` at all.
- Rail invents `href="#"` for an account without an href, `pnpm exec vitest run tests/packets/F23/found/rail-account.test.ts`: `Rail` renders an anchor to `#` instead of a button or plain element like Sidebar's account foot.
- Rail reserves 33 px for channel and helper headings whose labels are absent, `pnpm exec vitest run tests/packets/F23/found/rail-spacing.test.ts`: Sidebar omits the headings (0 spacers) while Rail still inserts both 33 px spacers (2 spacers), so signs no longer line up with Sidebar.
- Table loading shapes do not pulse, `pnpm exec vitest run tests/packets/F23/found/table-loading.test.ts`: the loading rows have no `animate-wait`, unlike Skeleton's grey shapes and MOVE-waiting-F23.
- A primary Table column that is not first gets a fixed-width header and a flexible cell, `pnpm exec vitest run tests/packets/F23/found/table-columns.test.ts`: header cell 2 is `w-90 shrink-0` while body cell 2 is `flex-1`, so header and body columns disagree.
- Progress announces raw aria values outside its own track, `pnpm exec vitest run tests/packets/F23/found/progress-aria.test.ts`: `150 of 100` renders `aria-valuenow="150"` against `aria-valuemax="100"`, and negative values or a zero total are unclamped while the bar clamps them.
- Dialog gives the keyboard to the first button instead of `[data-safe]`, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "safe button gets the keyboard"`: with Delete before Keep it (`data-safe`), focus lands on Delete.
- Dialog does not keep Tab or Shift+Tab inside itself, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "Tab and Shift+Tab stay inside an open Dialog"`: on the second Tab focus lands on the button behind the dialog.
- Sheet marks itself `aria-modal` but does not trap Tab, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "Tab stays inside an open Sheet"`: Tab from the close button leaves the sheet for the page behind it.
- Toast restarts its full timer after the pointer leaves instead of resuming the time left, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "hovered Toast pauses"`: after 3 s of 5 s then hovering, the toast is still there 2.1 s after leaving the pointer.
- Toast has no swipe-down gesture, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "Toast swiped down"`: dragging it down 30 px moves it 0 px instead of following the finger (MOVE-toast-F23).
- A long Toast message is clipped, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "long Toast message"`: the text wraps past the fixed `h-44 overflow-hidden` box and its last lines are cut off.
- Panel with both href and onPress ignores onPress, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "Panel with both href"`: pressing the link never increments the onPress counter, unlike Row and SettingsList.

## What held

- A long Sheet title does not overlap its content, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/packets/F23/found/behaviour.spec.ts -g "long Sheet title"`.
- Closed Sheet and Dialog mount nothing, disabled Panel is inert with no link and `opacity-50`, empty Table shows its two lines, Notice tone roles and icons, Progress width clamping/colors, Step and StepBar states/counts, Toast icons, Skeleton 200 ms delay and `animate-wait`, and Empty figure/words, `pnpm exec vitest run tests/packets/F23/found/holds.test.ts`.
- Every F23 part and movement matches its drawing in dark and light, `PACKET=F23 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts tests/visual/parts.spec.ts tests/visual/moves.spec.ts`: 23 passed.
- No hardcoded hex colors in the surfaces, `grep -rnE '#[0-9a-fA-F]{3,8}\b' packages/ui-web/surfaces packages/ui-web/controls`: no matches.
- Direction uses logical start/end classes only, `grep -rnE '\b(pl-|pr-|ml-|mr-|text-left|text-right|border-l|border-r)\b' packages/ui-web/surfaces`: no matches.
