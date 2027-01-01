# 1. What Wiglaf is

**In one line:** a crew of AI helpers that works while you don't. You watch them live, and nothing leaves without your yes.

Wiglaf is a hosted product for many customers from the first day. It starts as an assistant you talk to all day, in the style of Claude Duet. The same parts then make the next products: a work assistant, a team space, a coding app, a customer list, live control of a computer. It runs on open-weight models, and its computers come from Zeish.

**Who it's for:** a person or a small team with too many small jobs. The sample customer on every mockup is Lantern Events, where Meera runs events with Dev and Lina.

**The five rules behind every screen**

1. **One lasting chat.** Long work moves to Tasks and reports back. A channel is for a subject or a group. A temporary chat leaves nothing behind.
2. **Work is something you watch.** Each helper has a window that shows what it's doing now: the web page, the code, the sheet. A computer has its own page with its screen live, and you can take control.
3. **Coral is Wiglaf itself and your yes.** A coral button or a coral card always means that your yes is needed. Stop, pause, errors, unread dots and people are never coral. If no button and no card is coral, you can put the phone down. Only the website and the sign-in page may use coral as decoration.
4. **Nothing leaves without a yes that shows everything.** The same card appears on the web, on the phone and in a message.
5. **Everyday words.** Turns, actors, tiers and sandboxes never appear on a screen.

**Opening the app costs nothing.** Today is a ready recipe that fits the moment, or the plain Today. A model makes a screen only when the person says something.

**What it isn't:** it doesn't train models, trade, move money between accounts, or pretend to be a person. It uses no leaked or private code from other companies.

## 1.1 The words we use

| On the screen | In the code | What it is |
| --- | --- | --- |
| Wiglaf | the main agent, trade `main` | The one you talk to. It hands work to helpers |
| Helper | `Helper` | A worker with one trade, its own tools and its own limit |
| Live window | `HelperRun`, `TileFrame` | What a helper is doing right now |
| Task | `Task` | Work that takes a while, with steps, a cost and an end |
| Your yes | `Approval` | A decision only a person can make |
| Tool (in the left bar) | block | Docs, Sheets, Customers and so on |
| Connection | `vault_connections` row, or `mcp_servers` row | Someone else's app that Wiglaf can read or use |
| Chat | a row in `channels`, kind `main` or `temporary` | Your own lasting chat, or one that leaves nothing behind |
| Channel | an `agents` row with `owner_kind = 'channel'`, and a room actor once people are added | A subject with its own instructions, files and memory. One switch: only me, or people I add. Others call it a project |
| Computer, browser | hand | A rented machine, or the person's own |
| Take control, hand back | takeover | The person drives, and the helper sees nothing |

Every agent belongs to a person or to a channel. Nothing else has one.

Helpers and their trades: **Scout** (web, sky), **Fixer** (code, mint), **Ledger** (numbers, amber), **Quill** (writing, pink), **Desk** (people and apps, violet). Wiglaf itself is coral. People can rename helpers and make new ones. A new one picks one of the five trades for its color and sign.
