# React, web and phone

- The mockup is the spec. Open `design/screens/<on>/<theme>/<id>.html`, read its sizes, and use the tokens. No color, size or font that isn't a token.
- A component draws. It doesn't fetch, decide or format money. Data comes from `useRead`, a press is a `useCommand`, news comes by `useWire`, and `useConnection` says if there's a line (`contracts/protocol/client.ts`, made by `packages/client`). Words come from `packages/i18n`.
- Three kinds, kept apart: **parts** (`ui-web`, `ui-mobile`: a button, a panel), **pieces** (in a block: a task card), **screens** (put pieces together and say what happens when it's loading, empty, offline, not allowed or failed).
- Up to 150 lines. Split it when a part has its own state or its own name.
- Compose with children and small parts. No component with eight booleans.
- State: server data in TanStack Query, what's in the address bar in the router, the rest in the nearest component. A Zustand store only for what many screens share, such as the socket and the draft queue.
- No effect to work out a value. Work it out while drawing. Effects are for the world outside React.
- The web and the phone share `packages/client` and each block's `CardModel`. They don't share drawn parts.
- Something of another block goes into a slot: `<ItemSlot ref={ref} size="card" />` for an item, `<Slot name="yes" />` for an empty place. The registry fills them. Never draw another block's thing yourself.
- A page in Settings sits in `<SettingsFrame>`, so its list is made in one place.
- A picture in an answer, a mail or a page from outside is never loaded from its own address. It could carry private words out.
- Load editors (sheet, board, code) only when they open. First load of the web app stays under 250 KB zipped.
- Every pressable thing has a name for a screen reader, a visible focus ring and at least 44 by 44 points on a phone.
- `data-part` on the same boxes as the mockup (`sidebar`, `pane`, `header`, `composer`, `approval`, `yes`), and `testID` on the phone. The picture check measures them.
- Motion only from the tokens, which come from `design/motion.json`. Play it in `design/motion/index.html` before you build it. Put `data-move` on the part that moves. None of it when the person asked for less.
- Coral only for what needs a yes, and for Wiglaf itself. Never for stop, pause, unread dots or people. Removed code and errors take `bad`.
- Surfaces are solid and corners come from the scale in the tokens. Blur only on a bar that floats over something scrolling. No glow.
- Icons by meaning: `<Icon name="calendar" />`, looked up in `design/icons.json`. Never an icon package in a component. Another company's app: `<AppIcon connection={...} />`, which shows that company's own.
- A link looks like what it holds: no browser blue, no underline unless it's in running text.

## Words and languages

- No words in a component. `t('approval.sendTo', { count })`, from the `words/en.json` and `words/hi.json` beside the block. Both in the same change, and neither is a copy of the other.
- A sentence is one entry. Never glue two together, and never build one from a verb and a noun: the order differs in Hindi.
- Counts use the plural forms (`_one`, `_other`). Dates, hours, money and lists go through `packages/i18n`, which wraps `Intl`. `toLocaleString` and hand-made "₹" are refused.
- Only `LANGUAGES` in `contracts/protocol/ids.ts` names languages. No `if (language === 'hi')` anywhere.
- No fixed width on anything that holds words. Let it grow, then wrap, then shorten with the full text in its name. Try it in the made-up long language: `?lang=xx-long`.
- `start` and `end`, never `left` and `right`: `ms-2`, `pe-4`, `text-start`.
- Errors come as a code. The screen has the words.
- Names, addresses, code and quoted words stay as they are, with their own `lang`.

## Parts of a live screen

- Three doors in `packages/parts`, so the server never loads React and the web never loads the phone: `catalog/` (for each part its Zod schema, the same shape as in `contracts/protocol/screen.ts`, and the one line a model reads about it), `web/` and `phone/` (the drawing, and a story for each state).
- `yes` and `working` are empty places. The registry fills them with the approvals and helpers blocks, because a part may not import a block.
- A part gets data, never fetches it. It must look right with no rows, one, and a thousand, and with a name that's far too long.
- A part never asks for a yes. It names a command, and the gate does the rest.
- A new part has to earn its place: at least three moments need it, and no part that exists can do it. Each one costs about 70 tokens in every prompt.
