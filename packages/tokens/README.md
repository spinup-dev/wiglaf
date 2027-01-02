# tokens

Every color, size, corner, icon and time of Wiglaf, made from `design/` by `pnpm gen`. Nothing here is typed by hand, and nowhere else may one be written.

| You want | Use |
| --- | --- |
| A style on the web | The classes of `web.css`: `bg-panel`, `text-ink-quiet`, `border-line`, `rounded-panel`, `text-ui`, `h-36 gap-10` (numbers are px), `time-page ease-arrive` |
| The line around what's picked or open | `border-picked`, `border-t-picked`, `border-s-picked`, on the phone too |
| The ring around what has the focus | `focus-visible:focus-ring`. An element with a shadow keeps it. With the colors of the system it's an outline, so put no `outline-none` beside it |
| Where the web page changes | `max-side:` and `max-narrow:`, in CSS `@variant max-side { }`, in code `sizes.widths` |
| Another color on dark | `bg-panel dark:bg-fill`. It goes by `data-theme`, and by the computer only when nothing is picked |
| A style on the phone | The same classes for colors, sizes, corners, lines, shadows and text, from `phone.css` |
| A color or a size in code | `themes`, `hues`, `sizes` from `@app/tokens` |
| A movement | `movements.windowOpens` from `@app/tokens`, and `transition('windowOpens', 'window', 'left')` for Motion |
| An icon | `ICONS['chevron-down']` from `@app/tokens/web` or `/phone`. Only the kit's `Icon` uses it |
| An email | `email`, plain values, since mail programs know no variables |

- A hue has five strengths on the ground it stands on: `sky`, `sky-light`, `sky-deep`, and for words `sky-text`. Its tints are `sky-wash`, `sky-tint`, `sky-strong`, `sky-edge`.
- Tailwind's own colors, corners and text sizes are switched off, so a class that isn't ours does nothing.
- For Hindi, set `lang="hi"`, also on a Hindi name inside an English title. The line height grows and the letters aren't pulled together. The phone knows no `lang`: there the kit's text takes `sizes.indic`, both numbers times the letter size.
- `transition-colors` with no time or curve beside it takes those of a button under the pointer: `time-leave ease-press`.
- Parts that come one after another have a number in their name: `transition('liveForms', 'part3', 'opacity')`. It's the number in the part's `data-move`, wherever the part stands on the page. So number them in the order they should come, from 0.

Change a value in `design/`, run `pnpm gen`, and both apps, the emails and the mockups' own copy follow.
