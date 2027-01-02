# ui-web

The parts of the web app, as drawn in `design/parts/web/`. A page takes all of them from here.

```tsx
import { ApprovalFrame, Button, Composer, Said } from '@app/ui-web';

<Said by="you" state={{ kind: 'sending', label: words.sending }}>{message.text}</Said>
<ApprovalFrame who="main" title={title} why={why} rows={rows} subject={subject} content={body} notes={unusual}
  yes={{ label: sendTo3, onPress: send }} no={{ label: dontSend, onPress: leave }} state={state} takesCursor />
<Composer placeholder={ask} add={{ label: addThing, onPress: openMenu }} send={{ label: sendWord, onPress: say }} />
```

| Folder | What | Of |
| --- | --- | --- |
| `controls/` | What you press and fill in: Button, Chip, Field, Picker, Segments, Switch, Check, Menu, Tip. And what you look at: Icon, Face, Person, Company, AppIcon, FileTile, Picture, Cursor | F22 |
| `surfaces/` | What holds things: Panel, Pane, Header, Sidebar, Rail, Row, Table, SettingsList, Sheet, Dialog, Toast, Notice, Empty, Skeleton, Step, StepBar, Progress, Spent | F23 |
| `ours/` | Composer, Said, ApprovalFrame, LiveHead, LivePart | F07 |

A page needs the styles once, in its own CSS: `tailwindcss`, `@app/tokens/fonts.css`, `@app/tokens/web.css`, and `@source` with the path to this package. `tests/visual/stage/stage.css` is the shortest one that works.

## What holds for all of them

- A part gets data and tells of a press. It fetches nothing and knows no words: the caller brings each one, drawn by `say` of `@app/i18n`, and amounts and times too.
- It's as wide as the place it stands in.
- `data-part` and `data-move` are for the picture check. `drawn.tsx` in each folder shows every state to it.

## The five of `ours/`

- **Composer** keeps the words itself, and gives them to `send`. With `text` and `onWrite` the caller keeps them. With `asksFirst` it's the tall box. Leave out `talk` and there is no microphone. Files go in as children. `state` is `ready`, `answering`, `offline`, `limit` or `listening`.
- **Said** shows a text letter for letter. Whoever draws Markdown gives the drawn thing as children, and sees to it that no picture loads from another host. While the state is `streaming`, each new word of a text fades in.
- **ApprovalFrame** asks, and then says what became of it: `waiting`, `sending`, `offline`, `sent`, `already`, `refused`, `ranOut`, `changed`, `notSure`. Keep the same element through all of them, and it folds by itself. `takesCursor` is for a card that the person opened, `isNew` for one that has just come. `size="row"` is the short one, whose yes opens the full one.
- **LiveHead** and **LivePart** come in by what stands around them: put `data-move="title"` and `part0`, `part1` on boxes of the page. A part changes from `loading` to `rest` without moving anything.

## Not by themselves

- `Dialog` on a page takes `withBackdrop`. Its button that changes nothing takes `isSafe`, and gets the keyboard first.
- `Rail` needs the same `channelsLabel` and `helpersLabel` as `Sidebar`, or the signs don't line up when the bar folds.
