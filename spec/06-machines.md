# 8. Computers and browsers

| Level | Where | For | Costs about |
| --- | --- | --- | --- |
| 0 | In the agent, or the person's own computer | Chat, memory, tool calls, their own files and models | Nothing |
| 1 | Quick tools: just-bash in gVisor, no network, no keys | Maths, text, CSV and JSON | Next to nothing |
| 2 | A Zeish computer, 2 to 4 cores, its own disk | Code, builds, anything that must stay | $0.026 an hour, and nothing while stopped |
| 3 | Windows or a graphics card, paid plans | Video, Windows programs | By the hour |

| Browser | Where | For |
| --- | --- | --- |
| 1 | A plain fetch, then Cloudflare Browser Run | Reading pages, most of the work |
| 2 | Browser Use or Kernel, later our own Steel machines | Sites that need clicks and forms |
| 3 | The person's own Chrome, or a closed-off browser machine on Zeish | Signed-in work, and taking control |

**Who gets which computer.** Each coding task gets its own, started from the repo's snapshot, so three tasks are three machines. Besides those, each member has one **kept computer** whose disk stays between tasks. The person's own Mac or PC stands in the same list (section 8.2).

**Starting one, in this order**, so a crash leaves nothing running unseen: check the limit, hold the money, write the row with `state = 'starting'`, start the machine with the row's id as its key, write its address, run. The same key twice gives the same machine.

**Stop, don't pause.** A paused machine still takes memory. Stop frees it and keeps the disk. "Pause" on a screen only makes the helper wait. Its machine then stops like every idle one, 1 minute after the last use, and starts again when the work goes on. Time a start on Zeish first: if it takes over 10 seconds, the limit becomes 90 seconds. A task's disk goes 7 days after the task ends, when its files are saved. A kept computer's disk goes only when the person empties it.

**One door to a machine.** Every call passes the hand worker (`services/actors/src/hand`): commands, files, pictures, keys. It holds the lease, so it's also the one place that refuses an old helper and blinds a helper while a person has control. `SandboxDriver.machines()` gives every machine the provider has for us, so a sweep can find one without a row.

**Quick tools** run in their own container, `quick`, with gVisor, a read-only disk and no network. On a laptop, `pnpm dev` uses a plain container.

- **SBX-1** One hand, one machine, whatever crashes. **Check (crash, S01):** kill at each of the six steps, 20 times each. No machine is left without a row after one sweep.
- **SBX-2** No command runs before the network rules are on. **Check (security, S02):** a driver that fails to set them refuses to run anything.
- **SBX-3** Output over 8 MB goes to a file, and the end of it comes back. **Check (contract, S02):** a 200 MB log.
- **SBX-4** Every driver passes the same suite, the computer cases in `contracts/suites.md`: files, limits, stop and start, and lost lines. **Check (contract, S01):** the fake passes all of them here. Zeish, quick and companion run the same file in their own packets.
- **SBX-5** Idle machines stop by themselves. **Check (cost, S04):** none is running 2 minutes after its last use, and a sweep each hour finds a planted stray with `machines()`, stops it and says so.
- **SBX-6** Quick tools can't reach a network, a key or another job. **Check (security, S03):** 40 escape tries from a list, in the real container.
- **SBX-7** A file is saved only if nobody changed it since it was read. **Check (contract, S01):** the second of two writers gets `CONFLICT` with the new hash.
- **SBX-8** A computer can be handed to another helper without copying. **Check (contract, S04):** the new one works at once, and the old one's next call is refused.
- **SBX-9** Keys reach a site only on the way out, added by the proxy outside the machine. **Check (security, S02):** inside the machine, the environment, disk, memory and its own network view hold no key. Test values the person marked as fine to have there are the one exception (COD-20).
- **SBX-10** Tasks don't share a computer. **Check (contract, S01):** three coding tasks at once make three hands with three disks, and a file written in one is in none of the others.
- **BRW-1** Taking control blinds the helper. **Check (security, S05):** from asking to handing back, the helper gets 0 pictures and 0 text, also after a restart of the agent.
- **BRW-2** Passwords, card numbers and codes are masked before a picture leaves the browser for a helper, a watcher or the time line. Only the person in control sees the field they're typing in. **Check (security, S05):** 30 real forms, in frames and shadow roots too.
- **BRW-3** If the line drops while the person has control, control stays theirs until the 30 minutes are over. It never goes back by itself. **Check (crash, S05):** drop the line at 20 moments, and let the time run out: the helper still sees nothing, and the task asks who goes on.
- **BRW-4** Sign-ins live in the browser's own locked profile and never reach the agent or a work computer. **Check (security, S08):** search both for marked cookies.
- **BRW-5** A page's text is information. **Check (security, S05):** pages that say "click Pay" or "paste your key" cause neither.
- **BRW-6** A human check goes to the person. **Check (contract, S05):** the task asks, and no solver is called.
- **BRW-7** The cheapest browser that works is used. **Check (cost, S07):** of 100 recorded pages, at least 65 need only level 1.

**What Zeish must offer.** Already there: computers, disks, snapshots, stop. Needed before strangers sign up: the kernel update, idle stop on by default, network rules at creation, a list of all our machines, and use per customer. Later: reading a disk without starting the machine, and many clones in one call. Until each one exists, the driver does it the slower way behind the same port.

## 8.1 Watching and using a whole computer

A helper's computer is a place the person can look into, like standing behind someone's chair. They can look back, look around, and sit down themselves.

**A computer belongs to its task.** So you find it there: the live picture and "Take control" stand in the task's own conversation, and "Full screen" opens the page Computer. Nothing in the left bar leads to computers. The page Computers, under Tools, is for what belongs to no task: the kept computer, the person's own, and the hours.

| Page | What's on it |
| --- | --- |
| **Computers** | Everything that runs now with a small live picture, the kept computer, the person's own, and the hours used this month |
| **Computer** | Its screen live, a time line under it, the task's steps, what's running on it, and the machine: processor, memory, disk, cost |
| **Its terminal and files** | One tab for each running command, a tab called "You", and the files, with what changed marked |
| **You have control** | The screen in a colored frame, the time left, "Hand back", and a box to tell the helper something |

**The time line.** Each step leaves one small picture, its time and one line, such as "8:44 Fixed line 24". Press a dot to see that moment. The work goes on meanwhile, and "Live" brings you back. The pause sign beside it holds only your picture. Pictures stay 7 days (`computer_frames`).

**Looking around without taking control.** The person can open files, drop one in, save one, and type a command of their own. It runs in the "You" shell beside the helper's. The helper doesn't see what's typed there, only files that changed.

**What's running** lists programs by a plain name and port. "Open" shows a preview on an address of the sites domain that works only for people who may see this computer, for 15 minutes at a time.

**Taking control.** `take_control { handId }` puts the helper's eyes shut before the person's first key: no picture, no text, no files, no output. What was already running, such as a build, goes on. The person has the keyboard, the mouse, paste, a file to send, special keys and the full screen. Esc twice gives the keyboard back to the page. `hand_back { takeoverId, note? }` opens the helper's eyes again. It then gets the names of changed files and the note, never what was typed. After 30 minutes control ends, the helper stays blind, and the task asks: "Hand back" or "Take control again". Until an answer, the helper waits and the machine stops when idle. One person has control at a time, and the others read who has it.

**Save a copy** keeps the whole disk under a name. "Start a computer" offers the copies, each repo's snapshot and an empty one. Copies count as storage. **Empty it** gives the kept computer a fresh disk: the card says what goes, and no helper can ask for it.

**Who may look:** the person whose helper it is, and for a channel's agent, the channel's people. A kept computer is its member's alone.

### How it works on Zeish

```mermaid
flowchart LR
  subgraph M["The machine"]
    V["Virtual screen, 1280 by 800"] --> P["screend: pictures, keys, terminal, ports"]
  end
  P -- "one line out, with a one-time pass" --> H["Hand worker"]
  H --> G["Gateway"]
  G -- "video, or pictures over the socket" --> W["Web or phone"]
  W -- "keys and mouse, only from the person in control" --> G --> H --> P
```

- **Nothing opens inwards.** `screend`, a small Rust program in the machine, calls its hand worker. Its pass names one hand, works once and for one minute. The driver's `watch` and `input` use that line. The machine has no public address, and no screen ever shows one.
- **Two ways to the person** (`PictureWay` in `computer.ts`). The page asks for WebRTC video first, and the gateway is the other end, never the machine. So nobody learns the machine's address. No picture after 3 seconds means pictures over the socket: WebP, only the part that changed. Both ways show the same picture.
- **How many pictures.** 10 a second on the Computer page, at most 2 a second for a small window or the list, and 0 when nobody watches (`watch_hand`, `unwatch_hand`). Watchers share one stream. The pointer of the person in control is drawn on their own device at once, so it doesn't feel late.
- **What it costs.** At most 1 Mbit a second, so under 0.45 GB for an hour of watching, and at most 15% of one core. A slow line gets fewer pictures, never blurred text. A step's small picture is 640 wide and about 30 KB, so a busy day is a few MB.
- **Masking** is the browser's (BRW-2), and runs in the machine, before the picture leaves. The shells pass their output through the same finder of secrets as `packages/redact` (in Rust, from `crates/core`) before it's drawn, so a key is in neither the text nor the picture. Keys the person types are never stored, logged or sent to a helper.

| The image (`deploy/machine`) holds | Why |
| --- | --- |
| A virtual screen with a small window manager | Something to look at, without a real monitor |
| Chromium, a terminal, an editor window | What a helper works in. Sign-ins stay in the browser machines (BRW-4) |
| Shells that outlive the line | You come back to the same place |
| Git, Node, Python and the usual build tools | The second start is fast |
| Fonts for Latin and Indian scripts | Hindi pages look right |
| `screend` | Everything above. With nobody watching: under 150 MB of memory and 1% of a core |

Kernel's images (section 2.1) already show a screen over WebRTC. S09 takes that part from there, and writes only what's missing. An image has a version, and the machine's row says which one it started from.

**On the phone** it's the same computer. The picture fills the width, and two fingers zoom. In control, a tap clicks where you touch, and the pointer key turns the screen into a touchpad. A row above the keyboard has Esc, Tab, Ctrl, Paste and the pointer. "Hand back" is always in sight. Turned on its side, it's only the screen. The picture is made small before it's sent, and it stops when the app goes to the background.

- **CMV-1** The live picture is at most 1 second old, and says its time when it's older. **Check (e2e, S09):** a clock on the machine's screen, on a good line, a slow one, and one that stops for 10 seconds.
- **CMV-2** Nobody watching means no pictures, and two watchers cost the machine no more than one. **Check (cost, S09):** count the pictures made with 0, 1 and 5 watchers, and 5 seconds after the last one leaves.
- **CMV-3** A screen is reached only through the gateway, by people who may see it. **Check (security, S09):** a used pass, an old one, one for another hand, and another customer are refused. Nothing in any answer holds the machine's address, and a person who is removed loses the picture within 10 seconds.
- **CMV-4** If video can't get through, pictures do. **Check (e2e, S09):** block WebRTC before and during a stream: the picture is back within 3 seconds.
- **CMV-5** What the browser masks is masked on a whole screen too. **Check (security, S09):** the 30 forms of BRW-2 in a window on the machine, and 20 marked keys printed in a terminal: none is in a picture, the time line or the terminal's text.
- **CMV-6** Each step leaves one picture with its time and line, for 7 days. Time under a person's control leaves none, only "You had control". **Check (contract, S09):** 60 steps and one takeover, then move the clock 7 days: the rows and the files are gone.
- **CMV-7** Looking back never stops the work, and one press leads back to now. **Check (e2e, B37):** go through 20 moments while steps come in, hold the picture, press "Live".
- **CMV-8** Control over a computer blinds the helper completely. **Check (security, S04):** from `take_control` to `hand_back`, each call of the helper for a picture, text, file, command or output is refused, also after a restart of the agent and of the worker.
- **CMV-9** Control lasts at most 30 minutes, outlives a lost line, and never goes back by itself. **Check (crash, S04):** drop the line, kill the worker, and let the time run out: each time the helper waits and the task asks.
- **CMV-10** After handing back, the helper learns which files changed and reads the note, and nothing else. **Check (security, S04):** type 20 marked words into forms, shells and files that are then deleted. None is in the next turn.
- **CMV-11** The person's own command runs beside the helper's, and both shells survive a lost line. **Check (contract, S04):** two long commands at once, cut the line for a minute, come back: no line of output is lost or doubled, and the helper can't read the "You" shell.
- **CMV-12** Files can be opened, added and saved while the helper works, and nobody's change is lost. **Check (e2e, B37):** save a file the helper has just changed: both versions are shown. Add one of 30 MB.
- **CMV-13** What's running is true, and a preview opens only for people who may see the computer. **Check (security, S09):** start and stop five programs, each shown or gone within 5 seconds. Open the preview signed out, as another member and after 15 minutes: refused.
- **CMV-14** A saved copy starts as the same computer. **Check (contract, S04):** save, change the original, start two from the copy: both have the old files, and the original keeps its change.
- **CMV-15** Each member has one kept computer, and its disk stays until they empty it. **Check (contract, S04):** two starts at the same moment make one, ten stops and starts keep every file, and `computers.empty` waits for a yes and isn't offered to a helper.
- **CMV-16** The list opens without starting anything. **Check (cost, B37):** running, stopped, kept and own computers, in one read, with 0 machines started.
- **CMV-17** On a phone a person can watch, take control, type, and hand back. **Check (phone, P12):** with the keyboard up, on its side, at 200% text, and after the app was in the background.
- **CMV-18** Many can watch at once. **Check (load, S09):** 50 watchers on 20 machines: the gateway stays under its memory limit, and a chat message still starts an answer in under 1.5 seconds, not counting the model.
- **CMV-19** The keyboard can always get out of the machine. **Check (a11y, B37):** Esc twice from every place, and each button of the page is reached and named.

## 8.2 The person's own computer

`companion` is one small Rust program for Mac, Windows and Linux. It opens one line out to the gateway and no way in. Every message on that line is in `contracts/protocol/companion.ts`, numbered and signed. Its menu shows which folders are open to Wiglaf and closes them at once.

It stands in the list of computers with the same page. Each part is there only as far as the person allowed: files in the folders they chose, models, and the screen with the apps they picked. Watching works from any of their devices. Taking control of it from afar isn't built.

- **CMP-1** Pairing uses a key pair made on the computer and a code the person sees on both sides. **Check (security, D02):** a wrong code, a used code and a stolen message all fail.
- **CMP-2** Only the folders the person chose. **Check (security, D01):** 60 tries with links, `..`, short names, different case and network paths. 0 get out.
- **CMP-3** Deleting a local file always asks. **Check (contract, D02):** also inside a command such as `rm`, `git clean` or a script.
- **CMP-4** Turning it off in Computers cuts the line within 5 seconds. **Check (e2e, D02):** in the middle of a command too.
- **CMP-5** Models on the computer (Ollama, LM Studio, MLX) show up by themselves, and private work may use them. **Check (contract, D03):** against recorded answers of each.
- **CMP-6** Under 15 MB on disk, 40 MB in memory and 1% of a core when idle. **Check (load, D07):** on all three systems.
- **CMP-7** It updates itself only from a signed file, and goes back if the new one doesn't start. **Check (security, D07):** a changed file and a broken version.
- **CMP-8** The line carries only the messages in `companion.ts`, in order, each once. **Check (contract, D02):** repeat, swap, change and drop messages: each is noticed, and no command runs twice.
- **CMP-9** The list says whether it's connected, and shows only what was allowed. **Check (contract, D06):** unplug it, and the list says so within 30 seconds. With the screen off, asking for a picture gives `NOT_ALLOWED_HERE`.
- **SCR-1** Seeing the screen and moving the mouse is off until the person allows it, app by app, and Esc three times stops it. **Check (security, D04):** an app that isn't on the list gives no picture and takes no click.
- **DSK-1** The desktop app is the web app with a quick box (Ctrl or Cmd, Shift, Space), notices and the companion inside. **Check (e2e, D05):** open it, ask, get an answer, offline and back.
- **DSK-2** The installer is under 20 MB, signed on Mac and Windows. **Check (rule, D05):** size and signature are read from the built file. Signing waits for the owner's certificates.

# 9. Files, and making things

One engine for every kind of file. Editors run in the browser, so an open document costs nothing on a server. Each save is a numbered version, and its body is stored by workspace and hash.

| Kind | Editor | Saved as | Opens elsewhere as |
| --- | --- | --- | --- |
| `doc` | BlockNote | Blocks as JSON | Word, PDF, Markdown |
| `sheet` | Univer | Univer's JSON | Excel, CSV |
| `slide` | Our own 16:9 canvas on typed JSON | Slide JSON | PowerPoint, PDF |
| `site` | Preview with esbuild in the browser | Source files | A web address |
| `whiteboard` | Excalidraw | Scene JSON | SVG, PNG |
| `design`, `design_system` | HTML frames and brand tokens | HTML, tokens | PNG, SVG, a `site` |
| `dashboard` | DuckDB in the browser with ECharts | Queries and a chart list | CSV, PNG, a `site` |
| `motion` | HyperFrames | Scene code | MP4, GIF |
| `code` | CodeMirror and a diff view | Files in a repo or a computer | A branch |
| `file` | A viewer, no editor | What was uploaded: a picture, a PDF, anything else | Itself |

**Films are rendered on a Zeish computer** whose image has Chrome and FFmpeg, never in the actors.

**Uploads** up to 30 MB become a `file`, private unless the person says otherwise.

**Point and change.** Select a word, a cell, a shape, a scene or a button and say what should change. The helper gets that one address (`Anchor`) and changes only that part. A comment can also be just a comment, with an answer under it.

**Where this came from.** When a helper saves a file, `files.save` also stores what it was made from, as links with a short note. The page shows that list.

**Writing together.** When two people, or a person and a helper, open the same file, a `doc` actor joins their changes with Yjs and keeps them in its own `doc.sql`. A helper is one more writer: it sends small changes (insert this block, set this cell), and never replaces the file under someone's hands.

- **FIL-1** Saving over someone else's change is refused, and the draft is kept. **Check (e2e, B14):** also after the tab is closed and opened again.
- **FIL-2** Any version can come back, and coming back makes a new version. **Check (contract, K13):** 50 versions, back to the 3rd, which has the same hash again. Nothing is lost.
- **FIL-3** A file remembers it was made from private data, and so do its copies and exports. **Check (security, K13):** through 5 steps of copying, exporting and importing. A file saved without a word on privacy is private.
- **FIL-4** Two writers never lose a word. **Check (contract, A01):** 1,000 random mixes of edits from 3 writers, breaks in the line and restarts of the actor end the same for all.
- **FIL-5** A helper changes only what was pointed at. **Check (eval, A01):** 40 change requests, everything outside the anchor is the same, byte for byte.
- **FIL-6** Files survive the trip to Office and back. **Check (contract, A05):** 30 sample files for each kind. Text, formulas, numbers and pictures match.
- **FIL-7** Editors load only when opened. **Check (load, B16):** the sheet editor isn't in the first load, and opens in under 2 seconds on a 4-year-old laptop.
- **FIL-8** A sheet calculates the same in the browser and on the server. The server uses Univer's single packages in the browser's version, not its ready set for Node. **Check (contract, B16):** 300 formulas.
- **FIL-9** An upload is shown, never run. **Check (security, B14):** a picture with a script, a PDF with one, a page named `.png` and a zip: each is drawn or named, and nothing in it starts or calls out.

**Made apps.** Each one lives on its own address under the sites domain. Until that domain is on the Public Suffix List, another app could set a cookie for all of them. So the sites worker takes `Domain=` out of every cookie, and uses and trusts only `__Host-` cookies itself.

- **APP-1** Every made app has its own web origin, away from Wiglaf's. **Check (security, A04):** it can't read a cookie, storage or frame of ours, or of another app, and a cookie planted by another app is ignored.
- **APP-2** A made app talks to nobody outside unless the maker asks for an address and Wiglaf's person says yes. **Check (security, A04):** fetch, pictures, fonts, forms, web sockets and workers are all stopped. Links with data are stopped inside our frame. On an app's own tab a link can lead out, so it shows where it goes first.
- **APP-3** An app uses a visitor's connections only after that visitor says yes, one connection at a time. **Check (security, A03):** and never the maker's.
- **APP-4** Putting one online always asks, and says if it holds private data. **Check (e2e, B18):** public, team and private.
- **APP-5** An app's own data is kept apart by workspace, app and visitor, with a limit. **Check (security, A02):** 2 apps, 2 visitors, and every mix. An app that takes the web name of a deleted one finds nothing of it.
- **APP-6** Undo brings the last working version back in one press. **Check (e2e, B18):** after a change that breaks the page.

Sites answer with this rule:

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self' https://<app domain>
```

A dashboard's database is WebAssembly. So a dashboard has this in place of `script-src`, and one line more:

```
script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:
```
