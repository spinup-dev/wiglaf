---
name: building-screens
description: How a screen, a part or a movement of Wiglaf is built so that it looks and moves exactly like its mockup. Load it before you write or change anything that a person sees, on the web or the phone. It says where the drawings are, how to read them as classes, which parts to use, how movement is done, and how the checks compare.
---

# Building what people see

Everything a person sees is already drawn. Your work is to build that, not to design it. What's drawn is measured afterwards, by a program that sees 2 px.

## 1. Look at it, then read it

| You build | See it | Read it as classes |
| --- | --- | --- |
| A screen | `design/screens/<web or phone>/{dark,light}/<Screen>.png` | `node build/look.mjs <Screen>` |
| A box on a screen | The same picture | `node build/look.mjs <Screen> --part header` |
| A part | `design/parts/<web or phone>/{dark,light}/<Part>.png` | `node build/look.mjs <Part>`, and `--phone` |
| One state | The same picture | `node build/look.mjs Button yes.hover` |
| A movement | `design/motion/strips/<id>.{dark,light}.jpg`, or play `design/motion/index.html` | Its entry in `design/motion.json` |

`look.mjs` gives the real thing: sizes, gaps, corners, colors by name, the icon's meaning, the words. Copy from there. Never measure a picture, never pick a color that looks close.

- A line that ends in "a picture of something else" is a recorded image: a helper's computer, a web page, a slide. Don't build what's in it.
- `to=Tasks` is where a press leads.
- A value in square brackets has no name. Then it belongs to a picture, or the drawing has a fault: `ask`.

## 2. Use the parts

`design/parts.json` lists all 42, with props and states. A screen is made from them, and adds only layout of its own. Before you write a `div` with a border, look for the part that is it: `pnpm find <word>`.

- No part fits? It isn't yours to invent: `ask`. A block never draws its own button, field, card, sheet or menu.
- Coral is Wiglaf itself and the person's yes. At most one coral button on a screen.
- Another company's app shows its own icon, from that service, or the link sign. Never a letter.
- Words come from `words/en.json` and `words/hi.json`. Use `start` and `end`, never left and right. Leave room for words that are 40% longer.

## 3. Style

`packages/ui-web/controls/button.tsx` is the first part, and it passes the check. Start yours the same way, with its `drawn.tsx` beside it: that file is how the check gets to see it.

```tsx
import { Icon } from '@app/ui-web';

<button className="flex h-36 items-center gap-7 rounded-button bg-fill-strong px-14 text-ink text-ui font-semibold
  hover:bg-fill-hover active:scale-97 focus-visible:focus-ring transition-colors time-leave ease-press">
```

- Numbers in a class are px: `h-36` is 36 px high. Tailwind's own colors, sizes and corners are switched off.
- A text of one line has the height of its font. One of several lines says its own: `leading-140`.
- Every box of a drawing is `flex relative shrink-0`. Say so where it matters, above all `shrink-0` and `min-w-0`.
- Dark and light come from the same class. Write `dark:` only where `look.mjs` shows two names.
- Mark each box that the drawing names: `data-part="header"` on the web, `testID="header"` on the phone. Each icon says what it means: `data-icon="share"`. The kit's `Icon` does that by itself.

## 4. Movement

Only numbers from `design/motion.json`, by name:

```tsx
import { transition } from '@app/tokens';
const grow = transition('windowOpens', 'window', 'left');   // { from, to, delay, duration, ease }
```

- Under the pointer, CSS: `time-tap`, `time-swap`, `time-press` with `ease-press`.
- What comes, goes or travels: Motion, with `layoutId` for a window that becomes a page. On the phone Reanimated, the system's own stack, and True Sheet.
- Mark what moves with the name of `el`: `data-move="window"`. The check looks for exactly that.
- Change only place, scale, see-through and color. For a width or a height let the library scale.
- It can be turned round in the middle, and a press counts while it moves.
- With less motion, the last state is simply there.

## 5. Every state

A screen isn't done with its happy picture. Build what `parts.json` and the spec name: empty, loading (nothing for 200 ms, then grey shapes of the same size), failed, offline, at the limit, and someone without the right to see it. `design/screens/` has States and PhoneStates for how those look.

## 6. Before you hand it over

1. Put your page beside the picture, in dark and in light.
2. Go through it with the keyboard only. Then with a screen reader's tree open.
3. Switch the language to Hindi.
4. `pnpm gate <job>`. A picture that fails comes back with the difference marked in `test-results/`. Mend the page, never the drawing and never the limit.
