# ui-mobile/surfaces

The phone parts that hold things, in React Native: the same names, sizes and states as `packages/ui-web/surfaces`.

| Part | What it is |
| --- | --- |
| `Panel` | A solid card with a line around it |
| `Bar` | The title line: back, a title, one or two signs |
| `Tabs` | Today, Tasks, Library, 50 high above the home line |
| `Row` | A line in a list: a lead, a name, a line under it, something at the end |
| `Table` | Rows and columns; two fit the phone's width |
| `Sheet` | Comes over the page from below, pulled away past a third of its travel |
| `Dialog` | A small window for one thing, never for a yes to an act |
| `Toast`, `ToastStack` | One line of what just happened, with Undo where there is one |
| `Step`, `StepBar` | One step of work, and how many steps of how many |
| `Progress`, `Spent` | A share of a whole, and what work has cost |
| `Empty` | Nothing here yet, and the one thing to do about it |
| `Skeleton` | The shape of what is coming, after 200 ms and never before |
| `Notice` | A line over a page: offline, paused, a new version |

- Styles are the class names of `@app/tokens/phone.css`, read by Uniwind. The host app imports that sheet in its CSS entry.
- Colours that React Native can't paint with a class (icons, figures) come from `useInk`, the token variable of the theme in use.
- Every time and curve comes from `design/motion.json` by `transition()`; each part that moves stops at once when the system asks for less motion.
- Words of the kit's own are in `words/en.json` and `words/hi.json`; everything else is a prop.
- `drawn.tsx` holds every part state and the five movements, for the picture and movement checks.
