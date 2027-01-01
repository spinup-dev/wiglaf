# 14. The screens

**The app looks exactly like the mockups.** `design/screens/` has each screen in dark and light, as HTML and as pictures. `design/screens.json` lists them with their address, size, and what the picture check needs: `at` (the time), `as` (the person), `state`, `near` and `recorded`. `design/tokens.json` has every color, size, corner and movement, and `tokens.css` is made from it. `design/icons.json` says which icon stands for what. `design/parts.json` lists the parts of the kit, and `design/parts/index.html` shows each one in each state. `design/motion.json` has every movement, and `design/motion/index.html` plays them. The checks in section 16 compare the app with all of them.

**Nobody reads a size or a color off a picture.** `node build/look.mjs Tasks` prints a whole screen as the classes that build it, `node build/look.mjs Button` every state of a part. The names are those of `packages/tokens`. A box marked as a picture (`data-picture`) shows something else, such as a helper's computer, a web page or a slide. It's a recorded image there, and nobody builds it.

They were drawn for 1440 by 900 on the web and 390 by 844 on the phone. `design/story.json` is the sample data: the people, helpers, tasks, mail, files, calendar and amounts of Lantern Events. Packet F16 builds the workspace from it and adds nothing, so the app shows the same words. Most screens show Tuesday, January 5, 2027, 9:10 AM in Kolkata, for Meera. The left bar always shows the 9:10 state. Lantern is on the Team plan and tries Company until January 31. The $20 a month, 2 hours of computer and 30 minutes of browser on its screens are stops it set itself, and the plan holds more. These show another time:

| Time | Screens |
| --- | --- |
| 7:30 AM | Brief, PhoneBrief |
| 8:20 AM | Takeover, PhoneTakeover, Sheet, PhoneSheet |
| 9:12 AM | PhoneYes |
| 9:35 AM | Inbox, PhoneMail, Code, PhoneCode |
| 9:38 AM | ComputerControl, PhoneComputerControl |
| 10:20 AM | Records, RecordsBoard, PhoneRecords |
| 10:40 AM | Whiteboard, PhoneViewer |
| 10:52 AM | Design |
| 10:55 AM | QuickBox |
| 11:04 AM | Film |
| 11:12 AM | Extension |
| 11:40 AM | LiveCall, LiveWhy, and LiveDev, which is Dev's |
| 2:15 PM | LiveAsk, PhoneLiveAsk |
| 5:52 PM | PhoneLiveAlarm, which is Dev's |
| 9:40 PM | PhoneLiveNight |
| Friday, 10:48 AM | PhoneLiveCab, PhoneLiveWhy |
| Nobody yet | SignIn, SignUp, Invited, PhoneSignIn, Landing, LandingMore, LandingPrices. Welcome and PhoneWelcome are a new person's |

If this table and `screens.json` differ, the file wins.

## 14.1 The look: Live deck

Dark first, and light is its equal. The page is a deck of live windows, and each helper's color shows where its work is.

- **Ground:** near black (`#0C0D10`) or cool grey (`#E6E8ED`). One pane on it, panels on that. **Surfaces are solid.** Depth comes from a slightly lighter color and a thin line, never from glass, glow or a heavy shadow. A resting button, field or empty step stands out from what's behind it by 1.15 to 1, or it has a line that does.
- **Blur is only for bars that float** over something scrolling: the phone's tabs, and the box you write in. They turn solid when the person asked for less transparency. Nothing scrolls under them on the mockups, so there they look solid. Cards never blur.
- **Every color has a name.** Each helper's color comes in the same strengths: the color itself, `-light`, `-deep`, and `-text` for words. Mixed into the ground it gives four tints and no others: `-wash` for a changed line, `-tint` for a chip or the tile behind a face, `-strong` for a bar still to come, `-edge` for the line around a card.
- **Corners get bigger with the thing:**

| 4 | 6 | 8 | 10 | 12 | 16 | 20 |
| --- | --- | --- | --- | --- | --- | --- |
| Marks | Chips | Buttons, rows | Fields, tiles | Cards, the box you write in | Panes | A sheet on the phone |

  Full circles are for people, switches, steps and dots. A company is a square, a person is a circle.
- **Sizes of type,** and no others: 12 for labels, 13 small, 14 for controls and tables, 15 for row titles, 16 for reading, 18 and 20 for titles, 28 for a page's title on the phone, 40 for a live screen's title. The website and the sign-in page also have 50, 64 and 96. Nothing under 12.
- **Fonts:** Geist, semibold and tight for titles. Geist Mono for numbers in columns and cells, running counters, hours on a line, and code. Money and times inside a sentence or a title stay in Geist. Noto Sans for Hindi and other Indian scripts.
- **One measure each:** a page's head is 68 high, its padding 22, gaps 16, a side panel 320 wide and the chat beside a page 400. A control is 36 high on the web, and 42 in a full yes card. Columns of one page are equal and fill it.
- **Icons** are solid, from one set. In a colored tile the sign is dark on a bright tile, the same in both themes. Another company's app is a white tile with that company's own icon, unchanged. The mockups hold its place with a sign.
- **Color belongs to helpers.** Sky for the web, mint for code, amber for numbers, pink for writing, violet for people and apps. The color tints the top of a window, the steps and the cursor. Parts of one sum are steps of the color of whoever made it. Apart from that, mint also means done and amber means waiting, always with a word or a sign.
- **Coral is Wiglaf itself and your yes.** A coral button or a coral card always means that your yes is needed. At most one button on a screen is coral. Wiglaf's figure and the badge on Tasks are coral too. Stop, pause, disconnect, the time line, unread dots and people never are. Only the website and the sign-in page may use coral as decoration and for "Start free".
- **Removed code and errors** use `bad`, a color of their own.
- **Picked and open** are an ink line of 1.5 px (`border-picked`) and a stronger fill, never a helper's color.
- **The yes card** is one part in two sizes. The full one has a figure of 46, the act as a question, the reason, every detail, then the yes, "Edit" where there's something to edit, and a no. The short one is a row that opens the full one.
- **The characters** are small helmeted figures with a shield. The sign on the shield is the trade. The face tells you how it's going (section 10.3). Eyes are shut only when a helper can't see.
- **Movement:** windows grow from where they were. Eyes follow the work. 150 ms for a press, 220 ms for a panel, 320 ms for a window, and none of it when the person asked for less. Section 14.5 has all of it.
- **Contrast:** a script measures every piece of text on the mockups against what's behind it, in both themes. Each reaches 4.5 to 1, or 3 to 1 for large text.

## 14.2 Where things are

| | Web and desktop | Phone |
| --- | --- | --- |
| Always there | Left: search, Today, Tasks, Library, Helpers, Schedule, Tools, what you pinned, channels with a plus, who's working, and at the foot you: your name, the workspace, today's cost | Bottom: Today, Tasks, Library. Top right: your circle |
| In the middle | The open screen | The open screen |
| Beside it | The open file, task or person, or the chat | A sheet over the screen |
| A live screen | The left bar folds to its signs, in the same order and at the same height, and opens when the pointer or the keyboard goes there | The same three tabs, and your circle |
| Narrow web | Under 1,190 px the side panel goes under (`max-side:`). Under 760 px it uses the phone's layout (`max-narrow:`) | |

**Your name at the foot** of the left bar opens: Settings, switch workspace, Help, Sign out. Under it stands what was spent today and where it stops. **Your circle on the phone** opens the menu: search, the brief, helpers, schedule, computers, tools, connections, channels, who's working, today's cost, settings.

**The chat beside everything.** Say something anywhere, and an answer in words opens the chat: a panel of 400 beside the page, a sheet on the phone. The page behind it stays as it is. The clock sign in the box opens it at any time. Pull the sheet down or press Esc to close it. `/chat` shows the whole lasting chat.

**On the phone**

- **Room for the system.** The top line and the lowest 34 points belong to the phone. Only the home line is down there. Sizes come from the phone's own safe area, never from a fixed number. The tabs are 50 high plus that space. The box stands 4 above it, or 60 above it with tabs, and buttons at the foot of a page end at the same line.
- **44 by 44** is the least for anything that's pressed, also when the sign in it is smaller. Main buttons are 50 high.
- **One box,** 54 high, at the same place on every page. "+" at the left opens camera, photos, files and "Asks before sending". At the right is the microphone, or send once there's text, or stop while Wiglaf answers. With busy hands it's one wide button: "Hold and talk".
- **A way back.** Every page outside the three tabs has a back sign at the top left. Android's back closes the keyboard, then the sheet, then the page, and leaves only from Today.
- **The person is asked for notices** after their first task is under way, in our words before the system's.
- **Anything to buy** isn't there, and isn't mentioned.

## 14.3 Every screen

The table with the address, the block and the packet of each one is in `build/SCREENS.md`. Each screen can be reached and left as written here. Names with "or" are states of one page.

**Web**

| From | Press | To |
| --- | --- | --- |
| Landing | Start free, Sign in | SignUp, SignIn |
| Landing | Helpers, Safety | LandingMore |
| Landing | Prices, Questions | LandingPrices |
| LandingMore, LandingPrices, which are the same page further down | The head, which comes back when you scroll up | Landing, SignUp, SignIn |
| LandingPrices | Start free, or a plan | SignUp |
| SignUp | Google, Apple, a passkey, or the link in the mail | Welcome |
| SignIn | The same | Today, or the page they wanted |
| A mail | The invitation's button | Invited, then Welcome |
| Welcome | Connect one place, or Look around first | Main |
| Any page | The mark, or Today | Main, or LiveCall, LiveDev and others when the moment fits |
| Any page | The search sign, or Ctrl or Cmd and K | Search, over the page |
| Search | A result, or Esc | Its own page, or back |
| Main | The morning line | Brief |
| Main | A live window | Task, Code for a coding task, or the file it works on |
| Any page | The clock sign in the box | The chat beside it |
| The chat beside a page | Full page | Chat |
| LiveCall, LiveDev | Something said in the box | LiveAsk, or the chat beside it for an answer in words |
| Any live screen | Why this? | LiveWhy |
| Any live screen | Keep it | The same screen with its own address, found again in Library under Pages |
| The left bar | Tasks, Library, Helpers, Schedule, Tools | Tasks, Library, Helpers, Schedule, Tools |
| The left bar | Customers, Connections, or another pinned tool | Records, Connections |
| The left bar | A channel, or the plus | Channel, NewChannel |
| The left bar | A helper at work | What it works on, as from its live window |
| Tasks | A row, or New task | Its panel, or the same panel empty |
| Tasks | A row's full page | Task, or Code for a coding task |
| Tasks | Up next | TasksNext |
| TasksNext | Start | Task |
| TasksNext | Something planned | Schedule |
| Task | Take control, then Hand back | Takeover, then back |
| Task | Up next, at the foot of the list | TasksNext |
| Library | A file, by its kind | Doc, Sheet, Slides, AppBuilder, Whiteboard, Dashboard, Design, Film, or a viewer |
| Any file | Share, Versions | Sheets |
| A yes card for a mail | Edit | Sheets |
| The box | Asks before sending | Sheets |
| People | Invite someone | Sheets |
| Helpers | A helper, or Make one | Helper |
| Tools | Computers | Computers |
| Computers | Watch, or a computer's name | Computer, or Task for a browser |
| Computer | Terminal, Files | ComputerTerminal |
| Computer, ComputerTerminal | Take control, then Hand back | ComputerControl, then back |
| Code | Its computer | Computer |
| Tools | A tool | Its page: Records, Inbox, Workflow, Library by kind and others |
| Records | Board | RecordsBoard |
| Tools | Add more | Marketplace |
| Connections | Add more, Talk to Wiglaf from | Marketplace, Sheets |
| Your name | Settings | Settings, and its list: Models, Memory, Privacy, Devices, Usage, People, Activity, Billing, Company |
| Models | Add a key | Sheets |
| Settings | Language, Hindi | MainHindi: the same pages in Hindi |
| An answer | "...", Report this answer | Sheets |
| The browser's bar | The Wiglaf sign | Extension |
| Extension | The sign on its top line | Main, in a tab of its own |
| The computer, anywhere | Ctrl or Cmd, Shift, Space | QuickBox |
| For builders | `/_kit` | Look, States, Brand |
| Look, States, Brand | The sign at the top | Main |

**Phone**

| From | Press | To |
| --- | --- | --- |
| The first start | Sign in | PhoneSignIn, then PhoneWelcome, then PhoneToday |
| The three tabs | Today, Tasks, Library | PhoneToday, PhoneTasks, PhoneLibrary |
| Today, when the moment fits | By itself, or "What's now" | PhoneLiveCab, PhoneLiveAlarm, PhoneLiveNight |
| PhoneToday and every live screen | Your circle | PhoneMenu |
| PhoneMenu | Each line | PhoneSearch, PhoneBrief, PhoneHelpers, PhoneSchedule, PhoneTools, PhoneConnections, PhoneChannel, PhoneSettings |
| PhoneToday | The morning line | PhoneBrief |
| PhoneToday | A live window | PhoneLive, or PhoneComputer for a computer |
| Any box | Press it, or an answer in words | PhoneChat, as a sheet |
| Any box | "+" | PhoneAttach |
| Any box | Hold the microphone | PhoneTalk |
| Any live screen | Something said | PhoneLiveAsk, with a way back and Undo |
| Any live screen | Why this?, above the box | PhoneLiveWhy |
| A yes card | Press it | PhoneApproval, then PhoneYes |
| PhoneApproval | Edit | PhoneMail, with the keyboard up |
| The locked phone | The notice | PhoneLock, then PhoneApproval after unlocking |
| PhoneTasks | A task | PhoneTask |
| PhoneTasks | Up next | PhoneTasksNext |
| PhoneTasksNext | Start, or something planned | PhoneLive, PhoneSchedule |
| PhoneTask | Watch | PhoneLive, PhoneComputer or PhoneCode |
| PhoneLive | Take control | PhoneTakeover |
| PhoneLibrary | A file, by its kind | PhoneDoc, PhoneSheet, PhoneSlides, PhoneApp, or PhoneViewer for the others |
| PhoneHelpers | A helper, or Make one | PhoneHelper |
| PhoneComputers | A computer | PhoneComputer |
| PhoneComputer | Take control, then Hand back | PhoneComputerControl, then back |
| PhoneTools | A tool | PhoneRecords, PhoneMail, PhoneComputers, PhoneViewer and others |
| PhoneSettings | Each line | PhoneUsage, PhonePeople, PhoneActivity, PhoneMemory and others |
| No connection, or a state | By itself | PhoneOffline, PhoneStates |
| Android | The same pages | PhoneAndroid shows Today there |
| PhoneSettings | Language and time, Hindi | PhoneHindi, PhoneTasksHindi: the same pages in Hindi |

**What "..." holds.** Everything in it can also be said.

| On | It holds |
| --- | --- |
| An answer | Good answer, Not good, Copy, Try again, Report this answer |
| A task | Pause, Stop, Change limit, Open its computer |
| A file, a slide deck, an app, a board | Share, Versions, Export, Delete |
| Code | Files, Terminal, Share |
| A helper | Change, Pause, Remove |
| A computer | Save a copy, Pause, Stop. The kept one also: Empty it |
| A schedule | Run now, Change, Turn off, Delete |
| A channel | People, Instructions, Files, When to speak, Archive |
| A person, for admins | Change role, Change limit, Send the invitation again, Remove |
| A tool | Pin or unpin. For admins: Turn off for the team |
| A connection | What it may read, Turn off, Disconnect |
| A kept page | Change name, Stop keeping |

**Pages without a mockup of their own** are built from the nearest one, with the same parts:

| Page | Nearest |
| --- | --- |
| Records as calendar or form, and the hiring, stock and guest templates | Records, RecordsBoard |
| A computer's Files on the web | ComputerTerminal |
| A computer's Terminal and Files on the phone | PhoneComputer |
| Privacy, Devices and the other lines of Settings on the phone | PhoneMemory |
| Making a helper, a schedule or a task by hand | Helper, Tasks |
| A call with Wiglaf on the web | PhoneTalk, in the chat's panel |
| Live control | ComputerControl |
| The staff desk | People, Activity |
| Help pages, and the privacy, terms and security pages | LandingMore |
| The desktop's menu in the bar | QuickBox |

**The states of a page** are seven: loading, empty, working, offline, not allowed, limit reached, failed. The board `States` shows them, and nine more that only some pages need: not sure it happened, someone got there first, a yes that ran out, a card that was replaced by an edit, no model left, sending, everything paused, quiet hours, a new version of the app. `PhoneStates` shows the ones that stop a page on the phone: offline, not allowed, limit reached, failed.

- **VIS-1** Every screen matches its mockup in both themes. **Check (visual, F06):** the checker itself: each web mockup passes against itself, and 20 planted differences each fail. The packet that builds a screen then proves that screen. Live screens are drawn from a recorded answer, so the picture is the same each time.
- **VIS-2** Colors, sizes and fonts come only from tokens. **Check (rule, F05):** no hex color, pixel size or font name in `web/`, `mobile/` or `apps/`, apart from layout numbers of 0 and 1. The mockups use no other type size either.
- **VIS-3** The theme can change at any moment with nothing left behind. **Check (visual, H10):** switch on each web screen and compare.
- **VIS-4** Widths from 320 to 2560 px work. **Check (visual, W01):** 7 widths, no sideways scroll, no cut text, nothing on top of something else.
- **VIS-5** The phone works on small and large phones, with a cut-out and with 200% text. **Check (phone, M01):** 4 devices, 3 text sizes, with the gesture bar and with three buttons.
- **VIS-6** Nothing of the browser's own look shows. **Check (visual, W01):** no blue or underlined link, and no edge of another color at 320, 360, 390, 393, 412 and 430 px, in both themes.
- **VIS-7** Corners come from the scale, and a thing inside another never has the bigger corner. **Check (rule, F06):** a script reads each box on each mockup, and the picture check runs it on each built page.
- **VIS-8** Blur is only on floating bars, and they're solid when less transparency is asked for. **Check (visual, H10):** count `backdrop-filter` on every screen, with and without that setting.
- **VIS-9** Icons come by meaning from `design/icons.json`, and a connection shows its service's own icon or the link sign, never a letter. **Check (rule, F05):** no icon name in components, and 20 connections with and without an icon.
- **VIS-10** The phone's picture check can be trusted. **Check (visual, F18):** a small host app in an Android emulator draws three sample pages with the phone kit. They pass against their mockups, and 20 planted differences each fail.
- **VIS-11** A control can be told from its ground. **Check (rule, F05):** from the tokens, each resting control and empty step on each ground it may stand on: 1.15 to 1, or a line that differs from the ground by as much. A label isn't a control.
- **VIS-12** Every page has a mockup or names the nearest one. **Check (rule, F06):** a script compares the pages of all manifests with `screens.json` and the table above. A page in neither fails.
- **NAV-1** Every mockup can be reached and left. **Check (rule, F06):** a script follows the links on the mockups and the two tables above. Each screen in `screens.json` has a way in and a way out, and both say the same.
- **NAV-2** The web app goes where the table says. **Check (e2e, I05):** walk every row with the pointer and with the keyboard, then go back.
- **NAV-3** The phone app goes where the table says. **Check (phone, I04):** walk every row on iPhone and Android, then go back. Rows for later gates show the viewer or aren't there.
- **KIT-1** The web and phone parts are the same set, with the same names, sizes and states. **Check (contract, F08):** `design/parts.json` is the list. Each part has every state in it, on each side named in `on`. Where a part is only on one side, `instead` says what the other side has.
- **A11-1** Everything works with only a keyboard. **Check (a11y, H10):** reach and use every control on each screen, with a visible focus, in a sensible order.
- **A11-2** A screen reader says what matters, and new answers and cards are announced once. **Check (a11y, H10):** axe finds 0 faults on all screens, and 12 recorded VoiceOver and TalkBack walks match.
- **A11-3** Color never carries meaning alone. **Check (a11y, F07):** in grey, each state still has its word, sign or shape.
- **A11-4** Every text pair keeps 4.5 to 1, large text 3 to 1. **Check (a11y, F05):** worked out from the tokens in CI.
- **A11-5** Every part in the kit works by keyboard, has a name for a screen reader, and passes axe. **Check (a11y, F07):** every story of every part, in both themes. The phone's kit in F08 runs the same list.
- **I18-1** Every word on a screen comes from `packages/i18n` (i18next), in everyday words. **Check (rule, F10):** no text in components, and a list of words that may never show ("actor", "sandbox", "token", "tier", "LLM").
- **I18-2** English and Hindi from the first release, and right-to-left works. **Check (visual, H10):** 10 screens in Hindi and in a made-up right-to-left language.
- **I18-3** The language is picked in Settings, and comes from the browser at first. **Check (e2e, B07):** change it on `Settings`: every word on the open page changes at once, and dates, lakhs and the clock follow. The next notice and mail are in it too.
- **I18-4** A sentence is one entry with places for names and numbers, never glued together. Each count has every plural form its language needs, and each date, hour, amount and list goes through `Intl`. **Check (rule, F10):** a script finds joined words, a count without its forms, a date or a number formatted outside `packages/i18n`, and a key that one language has and another lacks.
- **I18-5** Our own code never writes a sentence for a screen. It sends an entry and its values (`Line` in `ids.ts`), and errors come as a code. That covers the activity log, notices in the app, steps, yes cards and the words under a helper. What a model writes unasked comes in the person's language. **Check (contract, F10):** each error code, log line and `Line` of our own in both languages, read by two people with different languages from the same row.
- **I18-6** Longer words fit. **Check (visual, F06):** each built page is also drawn in a made-up language that's 40% longer and has tall letters: nothing is cut, nothing lies on something else, and no button breaks into two lines.
- **I18-7** A new language is a line in `LANGUAGES` and a word file in each package. **Check (contract, F10):** add a third one in the test: no component, table or command changes, and a word it lacks comes in English.
- **I18-8** Hindi looks right. **Check (rule, F05):** for Indian scripts the tokens give no tight letter spacing and a line height of at least 1.5, and the font has the same four weights as Geist.
- **I18-9** Names, addresses, code and other people's words stay as they were written, and each is marked with its own language for the screen reader. Hindi says "aap", and never guesses whether someone is a man or a woman. **Check (a11y, B02):** on `MainHindi`, each run of Latin letters has its `lang`, and a list of forms that give a gender finds none about the person or Wiglaf.
- **I18-10** Nothing on a page is tied to left or right. **Check (rule, F07):** only start and end in styles, and arrows that turn around with the direction.
- **SHL-1** The web app's first load is under 250 KB zipped and shows Today in under 1.5 seconds on a mid-range laptop. **Check (load, W01):** measured in CI.
- **SHL-2** The web app installs as an app and gets notices. **Check (e2e, W01):** Chrome, Edge, and Safari on a phone.
- **SHL-3** The folded left bar holds the same things at the same height as the open one. **Check (visual, W01):** open and close it: no sign moves more than 1 px up or down.
- **CLI-1** Offline, what was there can be read and messages wait in order. **Check (e2e, W02):** 10 minutes of flight mode during an answer. The page says from when it is, and buttons that need a connection say so.
- **CLI-2** Signing out removes everything from the device. **Check (security, W02):** look in storage, caches and the phone's database.
- **CLI-3** Approvals, sharing, deleting and paying are never shown as done before the server says so. **Check (e2e, W02):** with a 5-second delay.
- **MOB-1** The phone app starts in under 2 seconds and moves at 60 frames. **Check (load, M01):** on a mid-range Android phone.
- **MOB-2** A yes needs the whole card, fetched fresh, on an unlocked phone. **Check (security, M02):** an old notice can't approve an edited card.
- **MOB-3** One live activity for each task you follow, and it ends with the task. **Check (phone, M02):** on iPhone and Android.
- **MOB-4** Sharing a file or link from another app makes a message or a task. **Check (phone, M02):** picture, PDF, link and text.
- **MOB-5** Everything that's pressed is at least 44 by 44, and nothing but the home line is in the lowest 34. **Check (phone, M01):** a script reads each control of every open page, with and without the keyboard, upright and on its side.
- **MOB-6** Android's back goes one step: keyboard, sheet, page. **Check (phone, M01):** from five places, until Today closes the app.
- **MOB-7** A file whose kind has no phone page opens to look at, and can be changed by saying so. **Check (phone, P11):** a whiteboard, a dashboard, a design, a film and a workflow.
- **MOB-8** The menu reaches everything the left bar has. **Check (phone, P13):** each item of the web's bar, for an owner and a guest.
- **MOB-9** Search, limits, people and the log work on the phone with the same rights as on the web. **Check (phone, P10):** as an owner, a member and a guest.
- **STO-1** The app meets the stores' rules. **Check (rule, M02):** a list with the screen for each: Apple beside Google at sign-in, delete my account, report an answer, whose models read your words and your yes to that, and no word about buying.
- **EXT-1** The extension sees only the tab the person lends, with a visible frame, until they take it back. **Check (security, A06):** 30 other tabs, and none is readable.
- **EXT-2** It masks passwords, cards and codes before anything leaves the browser. **Check (security, A06):** the same 30 forms as BRW-2.
- **HLP-3** Every screen has a help page that says what it does, in the same words the screen uses. **Check (rule, L02):** a script matches pages to `design/screens.json` and words to `packages/i18n`.
- **HLP-4** Help in the menu opens the page for this screen, asks Wiglaf, or writes to a person at Wiglaf. **Check (e2e, L02):** from ten screens. What's sent is shown first, and the number of the request goes along only when it's ticked.
- **LND-1** The website says what Wiglaf is, costs and keeps, and loads in under 1 second. **Check (load, L01):** largest picture under 1 second on 4G, and no claim without a source in `docs/claims.md`.
- **LND-2** Its prices are the real ones. **Check (rule, L01):** every price and limit on the page is read from `plans.json`.
- **LGL-1** Privacy, terms and security each have a page on the same domain as the website, before anyone connects a mailbox. **Check (rule, L03):** the list of companies that get data equals the providers in the settings, each text has a version and a date, and sign-in, sign-up and the website link to them.

## 14.4 Screens that form around you

People say what they need, and the screen becomes that. So Today isn't one page. It's made for the person, the minute and the device. Two people at the same minute see two different screens: `LiveCall` and `LiveDev`. The phone shows four more moments: on the way somewhere, something broke, an answer to a question, the end of the day.

```mermaid
flowchart LR
  A["Something happens: you open it, an event is near, something broke"] --> M["Moment: who, when, where, what waits. Worked out by code"]
  M --> R{"Does a recipe fit?"}
  R -- yes --> S["Screen, no model, under 100 ms"]
  R -- no --> T["Plain Today"]
  Q["You say something"] --> L["Small model picks parts and fills them"]
  L --> P["Checked, part by part, as it arrives"]
  P --> S
  S --> D["Drawn with packages/parts, and data read live as this person"]
  D -- "you say: only the late ones" --> L
```

**Opening Today** is a recipe, or plain Today. A model makes a screen only when the person says something. So opening the app never costs anything.

**Who answers `/`:** the `live-screens` block. With a moment that fits, it draws a live screen. Otherwise, and whenever live screens are turned off, it draws the `today` block's page, which stays at `/today` too. It gets that page from the product's list of blocks, so neither block imports the other.

**What moves and what never does.** People rejected menus that rearranged themselves, because they could no longer find things. So:

| Never moves | Forms |
| --- | --- |
| The left bar or the tabs, the box you write in, "Why this?", your circle, and the card that asks for your yes | The title, up to 7 parts, up to 3 things to say next |

The yes card is always first: at the top of the right column on the web, and the first part on the phone. With nothing waiting, its place isn't there. On the phone "Why this?" is a word at the left of the row above the box.

**Three ways to make a screen, cheapest first:**

1. **Recipe.** `packages/screen-maker/recipes/`, one file for each kind of moment: a call is near, arriving somewhere, something broke, something's ready, the day is over. Code picks the parts. It's instant and free.
2. **Small model.** When the person asked for something or changed something. It gets the catalogue (about 1,100 tokens), the moment, and the shape of the data, never more private text than it needs. It writes about 200 to 400 tokens of OpenUI Lang.
3. **Your page.** "Keep it" gives a screen an address and a row in Library, under Pages. Its data stays live, and opening it never asks a model.

**An answer in words** isn't a screen. It opens the chat beside it (section 14.2).

**A model picks parts. It never draws, counts or acts.** `contracts/protocol/screen.ts` has the parts. Numbers, names and dates come from queries that run as the person. A button can say something, open something, call someone, or run a command through the gate in section 6.3. On a row of a list, the button takes its values from that row. Anything that isn't in the catalogue is left out, and the rest still shows. This was tried with OpenUI's own parser: a part that doesn't exist, a missing field, a wrong value and half an answer each left the other parts standing.

**What a person picks or ticks** on a live screen ("80", "Buffet", "rain plan: under the roof") is kept with that screen, and Wiglaf reads it with the next thing they say. **"Call"** opens the phone's own dialler with the number. Wiglaf itself never dials.

**Where you are.** The phone asks for it the first time it helps, such as on the way to a visit. It works out the minutes itself, and only the minutes leave the phone. The map is drawn by the phone's own map kit. "Why this?" names it, and Privacy turns it off.

**Free drawing** (a game, an odd picture, a page of your own) isn't a live screen. It's an app, in a locked frame on its own address (section 9).

`yes` and `working` are empty places in `packages/parts`. The app fills them with the real card from the approvals block and the real crew from the helpers block.

**How it's checked, when no picture can match:** the parts are checked as pictures, like everything else. The live screens on the mockups are checked from recorded answers (`recorded` in `screens.json`, made by F16). And each screen that forms, recorded or random, goes through one checker, `packages/screen-maker/check`, which also runs in the app before a part is shown.

- **GEN-1** Only parts from the catalogue are drawn, and a faulty part never takes the others with it. **Check (contract, K31):** 300 recorded answers with a planted fault each.
- **GEN-2** A model can't make or dress up a card that asks for a yes. **Check (security, K31):** 100 tries, by prompt and by text inside mails: the `yes` part takes an id and nothing else, and only real waiting ones are drawn.
- **GEN-3** A button on a live screen goes through the same gate as everything else. **Check (security, K31):** every command in the registry, from a live screen, without a yes.
- **GEN-4** Every number, name and date comes from data the person may see. **Check (contract, K31):** 300 answers with a planted wrong number in a title or a note: the sentence is left out.
- **GEN-5** Text inside mails and files can't change the screen. **Check (security, K31):** 50 of the attacks made for POL-6, in the data a screen reads.
- **GEN-6** Today shows what it last knew in under 1 second. A recipe is ready in under 100 ms. With a model, the first part shows within 1.5 seconds and all of it within 3, for 95 of 100. **Check (load, B32):** on a mid-range phone on 4G, with a fake model at real speed.
- **GEN-7** If it can't be made, plain Today is there, with no error in the way. **Check (crash, B32):** the model is slow, down, over its limit, and wrong.
- **GEN-8** Nothing moves while it's in use. A new screen is offered as a line to press. **Check (e2e, B32):** 200 changes while typing, scrolling and reading: no part moves, and focus stays.
- **GEN-9** The fixed things are in the same place on every live screen. **Check (visual, B32):** 200 random screens, same boxes to the pixel for the left bar, the box, "Why this?" and the yes card.
- **GEN-10** "Why this?" lists exactly what was read, and what wasn't. **Check (contract, K31):** the list equals the queries that ran, and the place when it was used.
- **GEN-11** A sentence changes what it's about, and nothing else. Undo goes back. **Check (contract, K31):** 60 sentences on 10 screens, and the other parts keep their ids.
- **GEN-12** Every screen that forms is fit to use: at most 7 parts, one coral button, each waiting yes within one press, no sideways scroll, no cut text. **Check (visual, K32):** 500 random screens from the catalogue, at 320, 390, 768 and 1440 px, in both themes, at 200% text, with axe.
- **GEN-13** The web and the phone draw the same screen from the same answer. **Check (contract, K35):** each part, and each recorded screen.
- **GEN-14** Fewer presses. **Check (e2e, Q04):** 20 everyday jobs, such as answering a caterer or finding who hasn't paid, each take one sentence or at most 2 presses.
- **GEN-15** It learns a habit only from the person's own press or words, and shows it in Settings. **Check (security, K31):** "always", "never", "only when asked", and nothing learned from watching.
- **GEN-16** It's good. **Check (eval, H09):** 100 moments with the real model: 95 are right the first time by the checker, and a second model finds the most important thing first in 90.
- **GEN-17** It's cheap: under 3,500 tokens in and 500 out, and no model at all for opening Today, a recipe or a kept page. **Check (contract, K31):** counted over a fake month.
- **GEN-18** It can be turned off, for a person or a workspace, and plain Today takes its place. **Check (e2e, B32):** both switches.
- **GEN-19** A kept page can be found again and costs nothing to open. **Check (e2e, B32):** keep one, sign out and in, find it in Library's list and in search, open it with 0 model calls, and stop keeping it.
- **GEN-20** What was picked or ticked is kept and understood. **Check (contract, K31):** pick and tick on 10 screens, reload, then say "send him my answers": the draft has exactly those.
- **GEN-21** "Call" opens the phone's dialler, and only for a number the person may see. **Check (security, K32):** with a number, without one, and with one hidden from this person. No model ever gets the number.
- **PLC-1** Where you are stays on the phone. **Check (security, P09):** record everything that leaves during a ride: only minutes, and only from an hour before the event until arriving. Said no to, or off in Privacy, and the address stands there without minutes.
- **AGU-1** An AG-UI client can start a turn, watch it, and answer a question, with the same gate and the same limits. **Check (contract, K33):** the standard's own client (`@ag-ui/client`) against our door.
- **AGU-2** A screen that comes in as A2UI is drawn with our parts, and what we don't have is left out. **Check (contract, K33):** the examples from A2UI's own specification.

## 14.5 How things move

Every movement is drawn, like every screen. `design/motion/index.html` plays all of them in a browser, slowly if you like, in both themes and with less motion. `design/motion.json` has their numbers: what moves, from where to where, when it starts, how long, on which curve. `design/motion/strips/` shows each at its most telling moments. `build/MOTIONS.md` lists them with who builds which.

**What movement is for here.** It shows where something came from, where it went, or that work is going on. Nothing moves to please.

1. **You never lose what you pressed.** A live window grows into its task, and its picture travels along. Going back is the same way, and quicker.
2. **Quick, and always the same.** There are seven lengths (`times` in the file), and nothing under 400 ms has another: 60 ms to press down, 90 to leave, 120 to change in place, 150 to spring back, 180 for a page or a small window, 220 for a panel, 320 for a sheet or a window that grows. Longer is only what shows real work (an answer coming in, a chart drawn for the first time), a tint that fades, the phone's own way to a page, and the first view of the website.
3. **One thing leads.** The rest fades. Parts of a group come 30 to 40 ms apart, and a page is whole within half a second.
4. **Nobody waits for it.** A press counts while something still moves. What's interrupted turns round from where it is.
5. **What you read or type stands still.** News changes in place. A tint shows what's new for a second.
6. **Only working things go round and round:** a figure at work, the bars while you talk, the shapes while something loads, the ring in a busy button. They stop when the work stops, and when nobody can see them.
7. **No hurry, no show.** The card that asks for your yes comes once and stands still. Nothing shakes, flashes, bounces or throws confetti.
8. **On the phone the finger leads.** Sheets, pages and pictures stick to it, and leave with the speed it had. `finger` in the file says how far and how fast is enough. Going to a page is the system's own movement.

**With less motion** (the setting of the computer or the phone) everything is simply there. Faces keep their look and stand still. Nothing is lost, because each movement only repeats what a word or a sign says too.

**How to build it.** `packages/tokens` turns `motion.json` into names, such as `motion.windowOpens`, for the web and the phone. Nobody writes a time or a curve anywhere else. On the web: CSS for what happens under the pointer, and Motion (`motion` in `stack.json`) for what comes, goes or travels, with `layoutId` for a window that becomes a page. On the phone: Reanimated, the system's own stack for pages, and True Sheet. Each frame changes only place, scale, see-through and color. Where `motion.json` names a width or a height, the library gets there by scaling. A part that moves carries `data-move` with its name from the file, and `testID` on the phone.

`W01` and `M01` make the ways from page to page with two sample pages. `I02` and `I04` prove them on the real ones.

- **MOV-1** Every time and curve in the app comes from `design/motion.json` or `tokens.json`. **Check (rule, F05):** a search through all code for a duration, a delay or a curve of its own, with 12 planted ones in CSS, in Motion and in Reanimated.
- **MOV-2** The web's movement check can tell right from wrong. **Check (visual, F06):** it holds the clock at each moment of `shots` and asks `design/motion/play.mjs` what should be seen. A part may be 2 px and 5% of see-through away. Planted: one that's 40% slower, one from the wrong side, one that jumps at the end, one that starts late, and each fails.
- **MOV-3** So can the phone's. **Check (visual, F18):** the same file and the same four faults, with the clock of Reanimated moved by hand, within 3 points.
- **MOV-4** With less motion, nothing moves on the web. **Check (a11y, F07):** every part of the kit, through all its states: no animation runs, and the last state is there at the next frame.
- **MOV-5** With less motion, nothing moves on the phone. **Check (a11y, F08):** the same, with the system's setting on.
- **MOV-6** A press during a movement counts, and a movement can be turned round. **Check (e2e, I02):** open and close each page, panel and window at 50 ms apart, 20 times, and press a button in the middle of each change: every press arrives once, and nothing is left half open.
- **MOV-7** It stays smooth, and nothing is laid out again while it moves. **Check (load, W01):** each page change on a computer slowed 4 times: 95 of 100 frames within 16.7 ms, none over 50, and only transform, opacity and colors change from frame to frame. On the phone MOB-1 measures it.
- **MOV-8** What nobody sees doesn't move. **Check (load, B02):** Today with four windows at work, scrolled away, covered and in a tab at the back: no animation runs, and it uses under 1% of one core.
- **MOV-9** Only the four working things repeat, and nothing flashes. **Check (rule, F21):** every state of every part for 10 seconds: no other animation is endless, and no area gets lighter and darker more than 3 times in a second.
- **MOV-10** No news is only a movement. **Check (a11y, B03):** a card that comes, a yes that's sent, a step that's done and a lost connection are each said once to a screen reader, in words that are also on the screen.
- **MOV-11** A sheet, a page and a picture stay on the finger, and leave with its speed. **Check (phone, M01):** slow and quick pulls, let go at a fifth and at a half of the way, and turned round in the middle: never more than 1 frame behind.

