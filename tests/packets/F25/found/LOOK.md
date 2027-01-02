# F25, a second look

Tried to break the phone parts in `packages/ui-mobile/surfaces` with odd props, long content, Hindi, right to left,
text at 200%, less motion, fast turns, a finger that is taken away, Android's back and a screen reader's view of each part.

There is no phone here and F18 isn't built, so nothing was looked at in pixels. `stage.ts` runs the real files of the
package in Node: a small React (`react.ts`), a clock the test moves (`clock.ts`) and stand-ins for React Native, Reanimated
and Uniwind that do what the installed versions do. Two things to know when a part is mended:

- A test that needs something the stage lacks fails with a clear message. That is a fault of the stage, not of the part.
- Every test here was run once against a throwaway copy of the package with quick repairs, and passed. So each can be met.

Every command starts at the top of the repo.

## Faults that stop a phone screen

- **The sheet takes the whole app down on Android**, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "opens on Android"`: it has `accessibilityRole="dialog"`. React Native 0.88.2 knows no such role there, and `AccessibilityRole.fromValue` throws `IllegalArgumentException` when the view is made. `role="dialog"` is the one that exists. (SPEC 14.2, A11-5)
- **The sheet opens at the top of the page**, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "lower edge"`: `absolute inset-0 flex items-end` is the web's way. A box of React Native is a column, so `items-end` moves things sideways and the sheet stays at the top, under the clock. (SPEC 14.2, `phone-sheet`: it comes up from below)
- **A closed sheet is open**, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "not there while it is closed"`: without `withBackdrop`, which is off by itself, `isOpen={false}` is never read, so the sheet is drawn. (`design/parts.json`, state closed)
- **A sheet that starts closed asks to be closed**, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "starts closed"`: `onClose` is called 220 ms after the page is drawn, with nobody pressing. A page that goes back in `onClose` leaves by itself. (MOV-6)
- **An empty toast stack takes every press**, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "be pressed"`: it is as big as the page and has no `pointerEvents="box-none"`, so nothing under it can be pressed, also with no toast. The web's has `pointer-events-none`. (SPEC 14.5 rule 4, MOV-6)
- **`drawn.tsx` can't be loaded**, `pnpm exec vitest run tests/packets/F25/found/drawn.test.ts -t "can be loaded"`: `drawn-limit.tsx` asks for the second and third change of `tint3`, and `motion.json` has two, so `transition()` throws on import. No phone screen needs this file, but the picture check (F18) gets not one part and not one movement from it. (contracts/protocol/drawn.ts, PART-*-phone, MOVE-*-F25)

## Other faults of the sheet

- `onClose` comes twice for one press on the dim, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "asks once"`: once when it's down, and again when the page sets `isOpen` to false. (MOV-6)
- Android's back does nothing, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "back"`: it's no `Modal`, and nothing listens to `hardwareBackPress`. Back then leaves the page. (SPEC 14.2, MOB-6)
- Pulled 45% of its own height it goes back up, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "third of its own height"`: the third is taken of 440, the sheet in the movement's drawing. The drawn sheet is 281 high, so it needs 145, over half. (`finger.leavesPast`: a share of its size, MOV-11)
- It stays half open when the system takes the finger away, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "takes the finger"`: there is no `onPanResponderTerminate`, so a call or the notices leave it where it was. (MOV-6)
- A screen reader walks out of it into the page behind, `pnpm exec vitest run tests/packets/F25/found/sheet.test.ts -t "away from the page"`: `accessibilityViewIsModal` is on the inner box, which has nothing beside it. (A11-2, A11-5)

## Dialog

- Nothing in it takes the focus, `pnpm exec vitest run tests/packets/F25/found/dialog.test.ts -t "takes the focus"`: there is no way to say which button is the safe one, and the first thing in the window is the dim. (`dialog` in `motion.json`: the safe button has the keyboard. Its drawing has the ring on Keep it)
- The dim is a button without a name, `pnpm exec vitest run tests/packets/F25/found/dialog.test.ts -t "a name"`. (A11-5)
- It is 358 wide and never less, `pnpm exec vitest run tests/packets/F25/found/dialog.test.ts -t "narrowest"`: on a phone of 320 both its sides are off the glass, and its words and buttons stand right at the edge. (VIS-5)

## Toast

- Its time starts anew after a finger was on it, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "goes on counting"`. The same fault as F23's. (`toast`: 5 seconds)
- Its time starts anew each time the page draws itself with a new function, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "draws itself again"`: on a page that changes every few seconds it never goes. (`toast`: 5 seconds)
- It can't be swiped away, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "swiped"`. (`toast`: swiped down, it follows the finger)
- A long message is cut to one line, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "long message"`. (I18-6)
- The stack puts toasts at the end of the page and not in the middle, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "middle"`: `items-end justify-center` in a column. (The drawing of `toast`)
- VoiceOver can't reach Undo, `pnpm exec vitest run tests/packets/F25/found/toast.test.ts -t "reach Undo"`: the toast is itself a `Pressable`, which is one thing for it. (A11-2)

## Table

- Five columns leave the first one 38 less than nothing, `pnpm exec vitest run tests/packets/F25/found/table.test.ts -t "last columns"`: all are drawn, though its comment says that two fit and the rest wait. At three, the name has 146. (`design/parts.json`: on a narrow page the last columns go first)
- The grey shapes don't get lighter and darker, `pnpm exec vitest run tests/packets/F25/found/table.test.ts -t "grey shapes"`. The same as F23's. (`waiting`)
- The way it's sorted is only an arrow, `pnpm exec vitest run tests/packets/F25/found/table.test.ts -t "sorted by"`. The web says it with `aria-sort`. (A11-2)
- A heading that sorts is 16 high to the finger, `pnpm exec vitest run tests/packets/F25/found/table.test.ts -t "easy to hit"`. (SPEC 14.2, MOB-5: 44 by 44)

## What a screen reader gets

- VoiceOver never reads Progress and StepBar, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "land on"`: they have a role and a label, but not `accessible`, and on an iPhone that decides if a view is there at all. (A11-5, and `label` in `design/parts.json`)
- Progress says 150 of 100, -5 of 100, and a track from 0 to 0, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "own track"`. The same as F23's. (A11-2)
- The notice that the line is lost is not said when it comes, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "line was lost"`. (MOV-10)
- The dot on Tasks and the dot on a row are only coral, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "waits|unread"`. (A11-2)
- Done, now, next and stopped sound the same, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "which step"`. (A11-2)
- The title of a page isn't a heading, `pnpm exec vitest run tests/packets/F25/found/spoken.test.ts -t "title"`: the role is on the line around the back button, which VoiceOver never lands on. (A11-2)

## Size, language, movement, look

- Undo and the notice's button are 38 high and have no `hitSlop`, `pnpm exec vitest run tests/packets/F25/found/drawn.test.ts -t "44 points"`. The drawing's 38 can stay: 3 above and below fit inside. (SPEC 14.2, MOB-5)
- At 200% text the bar needs 80 and has 52, a tab needs 58 and has 50, a sheet's title needs 44 and has 28, `pnpm exec vitest run tests/packets/F25/found/language.test.ts -t "200%"`. (VIS-5)
- Hindi has the line height and the tight letters of English, `pnpm exec vitest run tests/packets/F25/found/language.test.ts -t "Hindi"`: nothing uses `sizes.indic`. (I18-8, README of tokens)
- The back sign points the wrong way from right to left, `pnpm exec vitest run tests/packets/F25/found/language.test.ts -t "turns the way"`. (I18-10)
- All ten tests of the movements fail, `pnpm exec vitest run tests/packets/F25/found/motion.test.ts`, all for now because `drawn.tsx` can't be loaded. With that mended in a copy, this was behind it:
  - `dialog`: the scene breaks when it opens. `drawn-moves.tsx` imports `PhoneButton`, and `drawn-parts.tsx` exports `ActionButton`.
  - `rows` and `limit`: whatever should start later starts at once. `timingOf` gives `withTiming` a `delay`, which Reanimated 4.7.1 doesn't have (it needs `withDelay`). Sheet and dialog are right today only because of that: their closing changes carry the delay of the drawing, 1,000 and 1,320 ms. Whoever mends it must take that off there.
  - `rows`: three rows have a tint from the start that should not be seen.
  - `toast` and `waiting` were right, and so were the ends with less motion, except `dialog`, which broke as above.
- The ring has no condition, `pnpm exec vitest run tests/packets/F25/found/drawn.test.ts -t "the ring"`: back, Undo, the notice's button, a table's heading and the sample buttons carry `focus-ring` at all times. Proven from F05's lead. Uniwind knows `focus:`, and not `focus-visible:`.
- A helper hangs at the end of its tile and in the middle of its height, `pnpm exec vitest run tests/packets/F25/found/drawn.test.ts -t "lower edge"`: about 3 points off in both. (PART-Panel-phone, PART-Row-phone)

## Outside this packet

- **No ring is drawn on a phone at all**, `sed -n '/@utility focus-ring/,/}/p' packages/tokens/phone.css; grep -n outline packages/ui-mobile/node_modules/react-native/Libraries/Components/View/ReactNativeStyleAttributes.js; grep -rn outline packages/ui-mobile/node_modules/uniwind/src`: the class is written with `outline:`, Uniwind hands that on as it is, and React Native only knows `outlineWidth`, `outlineStyle`, `outlineColor` and `outlineOffset`. That is F05's (`packages/tokens/domain/css.ts`). When it's mended, the buttons above have a ring all the time, until they are mended too.
- Nothing checks the types of this package, `cat tsconfig.json`: `packages/ui-mobile` is left out. With React Native's and Uniwind's own types, `tsc` names the missing `PhoneButton` and the `delay` at once.
- The sheet has corners of 12 in its drawing, and SPEC 14.1 and `design/parts.json` say 20, `grep -o 'border-radius: 12px 12px 0 0' design/parts/phone/dark/Sheet.html | sort -u`. The part follows the drawing.
- Reanimated 4 needs `react-native-worklets`, `pnpm peers check`. It's in `build/stack.json`, and the phone app has to bring it.

## What held

- Each drawn state of the 15 parts that has words, sizes, colors or icons was read with `node build/look.mjs <Part> <state> --phone` and compared box by box with what the part draws on the stage. Nothing differs but the ring, the sign's tile, and boxes that only hold another. Colors are names of both themes, so dark and light follow. The sheet was read from `design/parts/phone/dark/Sheet.html`, since `look.mjs` shows the screen of that name.
- Every class is one that Uniwind makes from `phone.css`. Its own compiler was run over the folder.
- No color, time or curve of its own, and nothing tied to left or right: `grep -nE "#[0-9a-fA-F]{3,8}\b|\b(pl|pr|ml|mr|left|right)-[0-9]|text-(left|right)|[0-9]ms" packages/ui-mobile/surfaces/*.ts*` finds nothing. Skeleton has its 200 ms from SPEC as a number of its own. `drawn-limit.tsx` has one `transformOrigin: 'left'`, in a sample.
- Each heading stands over its own column, also when the main one comes second, `pnpm exec vitest run tests/packets/F25/found/table.test.ts -t "own column"`. F23's fault isn't here.
- Tabs, presses, parts that are off, the home line under tabs and sheet, back and the dim on a dialog, 21 turns 50 ms apart, 5 and 8 seconds, and the 200 ms of Skeleton with and without less motion, `pnpm exec vitest run tests/packets/F25/found/holds.test.ts`.
- English and Hindi have the same words, `node -e "const k=o=>JSON.stringify(Object.entries(o).map(([n,v])=>[n,typeof v=='object'?Object.keys(v):0]));const r=l=>require('./packages/ui-mobile/surfaces/words/'+l+'.json');console.log(k(r('en'))===k(r('hi')))"`.

## Known limits, with no test

- Nothing in Sheet or Dialog moves for the keyboard, so it covers a field in their lower half. No rule of the spec names it for these parts. Whoever puts a field in a sheet has to move it: `react-native-keyboard-controller` is in `build/stack.json`.
- A sheet has no greatest height. One with a long list grows past the top line, and a list in it can't scroll. The chat comes in a sheet (SPEC 14.2), so its page has to give a height by `className`.
- A sheet let go quickly leaves in the same 220 ms as a slow one, and not with the speed of the finger (SPEC 14.5 rule 8). MOV-11 is measured in M01.
- `href` of Panel and Row, and `back` of Bar, do nothing without `onPress` and `onBack`. Their comments say so: the phone app has no router yet.
- A toast that changes its words under the same id keeps the old ones in the stack. The web's takes the new ones.
- TalkBack needs `accessibilityLiveRegion`, and VoiceOver needs `announceForAccessibility`: Toast has only the first, so an iPhone says nothing.
- Money of 12 signs, such as ₹1,23,45,678, is cut in its column of 80.
- `drawn.tsx` also has states for pressed and focus, which `contracts/protocol/drawn.ts` asks to leave out, since the check presses by itself.
- Not tried, because it needs a device: pixels, shadows, frames a second, real VoiceOver and TalkBack.
