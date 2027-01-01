# tokens

Every color, size, corner, icon and time of Wiglaf, made from `design/` by `pnpm gen`. Nothing here is typed by hand, and nowhere else may one be written.

| You want | Use |
| --- | --- |
| A style on the web | The classes of `web.css`: `bg-panel`, `text-ink-quiet`, `border-line`, `rounded-panel`, `text-ui`, `h-36 gap-10` (numbers are px), `time-page ease-arrive` |
| A style on the phone | The same classes, from `phone.css` |
| A color or a size in code | `themes`, `hues`, `sizes` from `@app/tokens` |
| A movement | `movements.windowOpens` from `@app/tokens`, and `transition('windowOpens', 'window', 'left')` for Motion |
| An icon | `ICONS['chevron-down']` from `@app/tokens/web` or `/phone`. Only the kit's `Icon` uses it |
| An email | `email`, plain values, since mail programs know no variables |

- A hue has five strengths on the ground it stands on: `sky`, `sky-light`, `sky-deep`, and for words `sky-text`. Its tints are `sky-wash`, `sky-tint`, `sky-strong`, `sky-edge`.
- Tailwind's own colors, corners and text sizes are switched off, so a class that isn't ours does nothing.
- For Hindi, set `lang="hi"`. The line height grows and the letters aren't pulled together.

Change a value in `design/`, run `pnpm gen`, and both apps, the emails and the mockups' own copy follow.
