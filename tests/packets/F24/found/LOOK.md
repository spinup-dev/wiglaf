# F24, a second look

Tried to break the phone parts in `packages/ui-mobile/controls`: every drawn state in both themes, presses, the keyboard, what a screen
reader gets, small phones, big letters, Hindi, reading from the right, movement and less of it. No phone and no emulator was used. The
parts run with real React in a browser, on the small React Native in `phone/`, which lays out, swaps left and right, and refuses a mixed
animation as React Native 0.88.2 does. `looks.spec.ts` measures with the picture check's own reading (`tests/visual`), within its 2 px.

The browser comes from `PLAYWRIGHT_BROWSERS_PATH`, and `pnpm install` and `pnpm gen` come first.

## Stops a screen

- **Field takes the whole page away when it says what's wrong.** `useWhy` moves the height of the reason from our code and its opacity by the phone, in one style. React Native throws "Attempting to run JS driven animation on animated node that has been moved to native", in an effect, so React drops the page. It happens as soon as an error comes, or changes, and not with less motion. Sign-up with a mistyped address ends there. The same was seen with React Native's own `AnimatedProps` and `TimingAnimation`, its types taken out, in node. Section 14.5: a height gets there by scaling. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "a page stays"`

## Serious

- The words of a main button can't be read on dark: white on `#F2F3F5`, 1.1 to 1. Drawn `on-ink`, and A11-4 asks 4.5. The ring while it works is as white. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "main button|Button looks"`
- Field and Picker are always 358 wide, so they run off every phone under 390: 30 px past the page's edge at 360, 70 at 320 (VIS-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/fits -g "fits on a phone"`
- No letters are named, so every part is in the phone's own font and not Geist (14.1, VIS-2), and Hindi doesn't take `sizes.indic`, as the tokens' README asks (I18-8): lines are 1.2 and 1.4 of the letter size, where 1.5 is the least. `pnpm exec vitest run tests/packets/F24/found/letters.test.ts`
- A Picker says its name and never what's picked: "When, button" (A11-2). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "what is picked"`
- A Field's hint and its error aren't tied to the field, so whoever comes back to it hears only "Your email" (A11-2). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "its hint and what is wrong"`
- The reason under a Field is 22 high and cut: a second line, in English or Hindi, and already one line at 200% text (I18-6, VIS-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/fits -g "shows all of"`
- Read from the right, the knob of a Switch that's on stands outside it, and the mark of Segments under another view (I18-2, I18-10). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/fits -g "from the right"`
- A Switch is 28 high, a Check 28 by 28 and a view of Segments 38 high for a finger, with no `hitSlop`. 44 by 44 is the least (14.2, MOB-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "hit with a finger"`
- Only the line of letters in a Field listens: a press in the upper or lower part of its 48 px does nothing (MOB-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "anywhere in the box"`
- An open Menu can't be closed without choosing: nothing listens for a press outside (`menu` in motion.json: "Esc, or a press outside, closes it"). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "outside an open Menu"`
- A closed Menu keeps its lines for the keyboard, unseen: Tab and Enter choose the first one (A11-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "closed Menu"`
- No part but Field shows that it has the focus: Button, Chip, Segments, Picker, Switch and Check are drawn with a ring, and have no code for it at all (A11-1, A11-5). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "shows a ring"`

## Smaller

- Person, Company, AppIcon, Picture, Face and a resting Cursor have a name but not `accessible`. VoiceOver passes over such a box, and says "M" for Meera or nothing (A11-5). TalkBack does find them. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "VoiceOver"`
- A Face is called by its name in our code: "numbers", in English, whatever the language, and a page can't give it another (I18-1). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "name it has in our code"`
- A helper in its tile carries a shield, which covers an eye. Drawn without. A free figure is 72 high, drawn 69.75. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "shield|Face looks"`
- The name of a Cursor stands under the arrow and to the left, 24 px from its place: a row was drawn, and a phone makes a column. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "Cursor looks"`
- Chip and Segments write at weight 400, drawn 500, and a pressed view stays quiet where its words turn ink. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "Chip looks|Segments looks"`
- The reason under a Field stands 2.4 px too low, and the whole is 4 px too high. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "Field looks"`
- The two colors of a FileTile run corner to corner. Drawn at 160 degrees, and there by 70%. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "two colors"`
- On dark, Menu, the list of a Picker and AppIcon throw a white shadow, since it's made of `ink`. 14.1 wants no glow. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "never a glow"`
- A Menu grows from its middle, not from the corner at its button, and only the first time: closing leaves its scale at 1 (`menu` in motion.json). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "a Menu grows"`
- The ring of a busy Button needs 900 ms for one turn, drawn 648 (`button`: 500 degrees in 900 ms). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "ring of a busy"`
- In Segments the new view has its ground before the mark is there, so nothing seems to travel. And the mark slides in from the start when the page comes (`choose` in motion.json). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "mark"`
- The eyes of a helper at work never move. `faces` in motion.json is F24's. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "eyes"`
- An app whose icon doesn't load is an empty tile, not the link sign (VIS-9). `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/pictures -g "link sign"`
- A Picture that failed once never shows another address. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/pictures -g "next one"`
- A Field without `value`, which is optional, forgets each letter at once. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "does not hold its words"`
- A Field loses its hint when its error is an empty text, which is what our own movement scene hands it. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "keeps its hint"`
- Person and Cursor are placed with `right` and `marginLeft`. A phone swaps them by itself, but I18-10 wants only start and end. `pnpm exec vitest run tests/packets/F24/found/letters.test.ts -t "left or right"`

## What held

- Menu, Picker, Switch, Check, Person, Company, AppIcon, Icon and Picture, in each drawn state but focus and a shown photo, in both themes. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/looks -g "looks as"`
- Roles, names, and disabled, busy, selected, checked and expanded. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "held: every control"`
- A secret Field hides its value on the screen and never hands it to a screen reader. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/hears -g "secret"`
- Disabled and busy parts do nothing, by finger, by a double press or by keyboard, and every other press counts once. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "held"`
- A Field that the page holds keeps its words and the focus when an error comes, with less motion. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/presses -g "the page holds"`
- Words 40% longer with tall letters, on a phone 360 wide. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/fits -g "held"`
- With less motion every change is there at once, and the ring stands still. `PACKET=F24 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts F24/found/moves -g "held"`
- No color, time or curve of its own. `grep -rnE "#[0-9a-fA-F]{6}|duration: [0-9]|delay: [0-9]" packages/ui-mobile/controls`

## Known limits, without a test

- F18 will compare the box with the `testID`. On a Button that's the pressed box, which has no color and no corner: the painted one inside is called `button-box`.
- The mark of Segments has its width in the style that the phone moves. React Native writes "Style property 'width' is not supported by native animated module" each time. What a real phone then draws wasn't seen.
- F05: `phone.css` writes the focus ring as `outline:`, which React Native doesn't know. These parts don't use it, so it isn't why their ring is missing, but a mend that reaches for the class `focus-ring` will meet it.
- A chosen Chip is drawn 3 px wider than one at rest. Ours always keeps that room, so with the right weight one of the two is 3 px off.
- `kind="date"` is a plain keyboard, and an address starts with a capital letter, since a Field can't say that it's for one.
- Company has no `picture` and Icon no `label`, though `design/parts.json` lists both.
- A Picker whose value isn't in its list shows the first line as if it were picked.
- A failed Picture says nothing in words unless the page hands them over.
- A name that begins with an emoji shows half of it. A chip of one digit is 37 wide. At 200% the line of a small chip is higher than the chip, and not cut.
- VoiceOver names no group: the label of a Menu and of Segments is lost there.
- Colors change at once where motion.json gives them 90 to 150 ms.
