// Makes packets.json. Only the coordinator runs it again, on a plan/ branch: node build/make-packets.mjs && node build/validate.mjs
//   A line: id | gate | weight | needs | owns | title | screens | sections of SPEC.md to read
//   Weight 1 is about an hour and a half for one agent that builds. Writing the tests is half of that again, checking a quarter.
import fs from 'node:fs';

const rows = `
F01|G0|4||/* tools build/rules|The repo: workspaces, exact versions, every check with its planted fault, pnpm gate, gen and find||2 3 15 16 17
F19|G0|4|F01|.github tools/ci tools/gate tools/gen build/commits.mjs build/ledger.mjs build/lib.mjs build/plan-branch.mjs|CI: the gate for each job, the merge bot, signing results in a job of its own, the nightly run||16 17
F02|G0|5|F01|packages/protocol|The shared shapes: contracts copied in, Zod schemas, the hash, JSON Schema, Rust types, and the first index.ts of every package||3 4 5 10 16 17
F03|G0|5|F01 F02|packages/db|Postgres: migrations, withWorkspace, the sign-in door, Drizzle types, the SQL tests||3 4 7
F04|G0|3|F02|packages/testkit|The test kit: a fake of every port and every door, a clock that stands still||3 15 16
F16|G0|4|F02|packages/testkit/world tests/fixtures|Lantern Events as data, from design/story.json, and the nine recorded answers of the live screens||14 15 16
F17|G0|3|F02 F04|packages/testkit/suites|The shared suites: computers, browsers, channels, connectors, blocks. Their cases are in contracts/suites.md||8 10 11 12 15 16
F05|G0|3|F01|packages/tokens packages/brand tools/repo/design.ts|Tokens and brand: web, phone and email copies from one file, fonts with Hindi, icons by meaning, and every time and curve of motion.json||2 14
F06|G0|4|F05|tests/visual|The picture check for the web: person, time and state set from screens.json, and the movement check||10 14 16
F18|G0|4|F06 F08|tests/visual/phone|The picture check for the phone: an Android emulator and a small host app, and the movement check||14 16
F22|G0|4|F05 F10|packages/ui-web/controls|Web parts you press and fill in: buttons, chips, fields, switches, menus, hints, icons, the characters||14
F23|G0|4|F05 F10|packages/ui-web/surfaces|Web parts that hold things: panels, bars, rows, tables, sheets, dialogs, notices, steps||14
F07|G0|3|F22 F23|packages/ui-web|Web parts that belong to Wiglaf: the box you write in, what was said, the card for your yes, live parts. And the whole kit together||14
F21|G0|2|F06 F07|packages/ui-web/boards|The kit beside its mockups: the look, every state, the brand sheet|Look States Brand|14 16
F24|G0|4|F05 F10|packages/ui-mobile/controls|Phone parts you press and fill in: the same set as on the web, in React Native||14
F25|G0|4|F05 F10|packages/ui-mobile/surfaces|Phone parts that hold things: the same set, with the phone's bar, tabs and sheets||14
F08|G0|3|F24 F25|packages/ui-mobile|Phone parts that belong to Wiglaf, and the whole kit together||14
F09|G0|5|F02 F04 F05 F07 F08 F10 F14 F16|packages/block-kit|The block kit: frames for the five sizes, slots, the settings frame, running commands, CardModel with its ready phone card||3 10 14
F20|G0|3|F02 F04 F06 F07|packages/block-kit/windows|The small windows every block uses: share, versions, edit a mail, add a key, link a chat app, invite someone, report, and what Wiglaf asks about|Sheets|10 14
F10|G0|3|F01|packages/i18n|Words in English and Hindi, dates, money, and choosing the language||4 14
F11|G0|3|F02|packages/telemetry|Traces, numbers and alarms, with no message text||15
F12|G0|4|F01 F15|deploy/single deploy/.env.example|One server: compose, health checks, the headers of the web app, pnpm dev with fakes||5 15
F13|G0|4|F01 F02|crates/core|The shared Rust crate: lines, keys, the hash, errors, test kit||8 15 17
F14|G0|2|F02|products packages/registry|Product lists and the registries that pnpm gen writes||3 10
F15|G0|5|F02 F03 F04|services/gateway services/actors|The two programs themselves: start, stop, health, images, migrations, and compose.ts that reads the folder compose/||3 15

K01|G1|6|F03 F04|services/actors/src/agent|The agent engine: a turn from message to answer, steps, stopping, limits||3 4 5 6 7
K34|G1|4|K01|services/actors/src/agent/recovery|After a crash: nothing twice, unclear acts, several tools at once||3 4 6
K02|G1|5|F04|packages/socket|The live connection: replay, snapshots, closing on time||3 5
K03|G1|5|F03 F04|services/gateway/src/auth|Signing up and in: Google, Apple, passkeys, email links, sessions, the first workspace, agreeing to the terms||3 4 5 13
K04|G1|5|F03 F04|services/gateway/src/routes services/gateway/src/middleware|The API: commands, uploads, the way back from another app's sign-in, limits, and its OpenAPI file||3 5 11 15
K05|G1|5|F04|packages/model-router|Which model, by privacy, ability and price||3 7
K06|G1|3|F12 F04|packages/model-catalog deploy/single/bifrost.json|Bifrost settings, the hourly model list, OpenRouter in one press||3 7
K07|G1|3|F04|packages/net-guard|Safe calls to outside addresses||3 7
K08|G1|5|F03 F04|packages/vault|Sign-ins to other apps: locked away, refreshed once, never returned||3 6 11
K09|G1|5|F04|packages/policy|The gate: never, private, risk, intent, addresses that could carry data out||3 6
K10|G1|3|F04|packages/redact|Finds and removes secrets||3 6
K11|G1|4|F03 F04|packages/budget|Hold, settle, limits for a day, a month, a task and a person, counting messages||3 5 6 7
K12|G1|2|F03 F04|packages/audit|The log that can't be changed||3 5 10
K13|G1|4|F03 F04|packages/files|Files and versions, each customer apart, by hash||3 4 9
K14|G1|4|F04|packages/memory|Memory: write, find, fix, forget||3 6
K15|G1|5|F04|packages/tools|The ten fixed tools, MCP, and the layers around every outside tool||3 6 11
K16|G1|2|F04|services/actors/src/quota|Shared limits of providers||3 7 15
K17|G1|4|F04|packages/prompt|The prompt, its versions, shortening long chats, model profiles||3 6 14
K18|G1|4|K01 K34 K05 K15 K17|tests/evals|50 real tasks with the real model. First job once a model key exists||6 7 15 16
K21|G1|4|F03 F04|packages/access|Who may do what||3 4 5
K22|G1|5|F04|packages/runs|Helpers at work: runs, live frames, pause and stop||3 5 6
W02|G1|5|F04 F10|packages/client|What the web and phone share: socket, data, the four hooks, the offline queue||5 14
W01|G1|5|F07 F10 F14 W02|apps/web|The web app's shell: left bar, routes and how pages change, themes, language, switching workspace, install||5 14
B01|G1|6|F20 F21|packages/blocks/chat|Chat: the whole lasting chat, the panel beside a live screen, the box you write in|Chat|5 6 10 14
B02|G1|6|B01 B03 F21|packages/blocks/today|Today: the live deck, with the live windows and the day's line|Main MainHindi|10 14
B03|G1|4|F20 F21|packages/blocks/approvals|The card that asks for your yes, and what Wiglaf does alone||6 10 14
B13|G1|3|F21|packages/blocks/sign-in|Signing in, signing up, opening an invitation|SignIn SignUp Invited|5 10 14
I01|G1|3||services/gateway/src/compose/g1.ts services/actors/src/compose/g1.ts apps/web/src/compose/g1.tsx|Gate 1 wired: the real pieces in place of the fakes||3 5 6 15
Q01|G1|4||tests/e2e/g1|Gate 1: a person signs up, asks, watches and comes back||5 6 10 16

B04|G2|7|F20 F21 B01|packages/blocks/tasks|Tasks: the list, one task as its own conversation, and what comes next|Tasks Task TasksNext|6 8 10 14
B05|G2|4|F21|packages/blocks/schedule|Schedule|Schedule|10 14
B06|G2|4|F20 F21|packages/blocks/connections|Connections, and the chat apps you talk to Wiglaf from|Connections|10 11 12 14
B07|G2|4|F20 F21|packages/blocks/settings|Settings: your day, the look, the language, models and keys|Settings Models|7 10 14
B36|G2|5|F21|packages/blocks/memory packages/blocks/privacy packages/blocks/devices|What it knows about you, who may read what, your devices, taking your data out, deleting your account|Memory Privacy Devices|4 5 6 10 13 14
B08|G2|4|F21|packages/blocks/helpers|Helpers: the crew, one helper, making one|Helpers Helper|6 10 14
B09|G2|2|F21|packages/blocks/usage|Limits and use|Usage|7 10 14
B10|G2|2|F21|packages/blocks/activity|The activity log|Activity|5 10 14
B11|G2|3|F21|packages/blocks/search|Search everything|Search|10 14
B12|G2|3|F21|packages/blocks/welcome|The first visit|Welcome|10 14
B24|G2|3|F21|packages/blocks/tools|The Tools page|Tools|10 14
B25|G2|5|F20 F21|packages/blocks/rooms|Channels: one for yourself first, with files, instructions and memory. Other people join in G4|Channel NewChannel|5 6 10 14
B38|G2|3|F21|packages/blocks/brief|The morning brief as a page|Brief|10 14
B32|G2|5|B03 B08 K31 K32 F21|packages/blocks/live-screens|Live screens: Today that forms, asking, changing, keeping, why|LiveCall LiveDev LiveAsk LiveWhy|10 14
K19|G2|5|F04|packages/watches|The brief, check-ins, schedules and watching for changes||3 6 10
K20|G2|3|F03 F04|packages/notify|Notices, quiet hours||3 12
K23|G2|4|F03 F04|packages/search|Search: titles, then text, only what you may see||3 4 10
K31|G2|6|F04 F16|packages/screen-maker|Screens that form: the moment, recipes, the model's language, the checker||3 6 10 14
K32|G2|5|F04 F07 F16|packages/parts|The parts of a live screen: the catalogue, and the web drawings||10 14
K24|G2|5|F04 F17|packages/connectors/google|Gmail, Calendar and Drive||3 11
K25|G2|3|F04 F17|packages/connectors/slack|Slack as a connection||3 11
K26|G2|3|F04 F17|packages/connectors/github|GitHub||3 11
K27|G2|4|F03 F04 F17|services/gateway/src/channels/core|The door for messages from outside: house bots, linking, blocking||3 5 12
C01|G2|3|F04 F17|services/gateway/src/channels/telegram|Telegram||12
C02|G2|3|F04 F17|services/gateway/src/channels/slack|Slack as a channel||12
C08|G2|3|B01 F04|packages/speech services/gateway/src/routes/speech.ts|Speaking into the box: what you say becomes text, and you press send||5 7 10 12 14
L03|G2|2|F05 F10|apps/legal|The privacy page, the terms, the security page, and who gets data||7 13 14
I02|G2|3|I01|services/gateway/src/compose/g2.ts services/actors/src/compose/g2.ts apps/web/src/compose/g2.tsx|Gate 2 wired||3 10 14 15
Q02|G2|4||tests/e2e/g2|Gate 2: a week with the assistant, on a fake clock||6 7 16

S01|G3|6|F03 F04 F17|packages/sandbox|Computers: levels, leases, a computer for each coding task, the kept one||3 6 8
S02|G3|5|F04 F17|packages/sandbox-zeish|The Zeish driver||3 8
S03|G3|4|F04 F17|packages/sandbox-quick services/quick|Quick tools, and the locked service they run in||3 8 15
S04|G3|6|S01|services/actors/src/hand|The hand worker, the one door to a machine: idle stop, handing over, the sweep, the kept computer, copies, and a person in control||3 8
S05|G3|5|F04 F17|packages/browser|Browsers: levels, taking control, masking||3 8
S06|G3|3|F04 F17|packages/browser-cloud|Browser Use and Kernel||3 8
S07|G3|3|F04 F17|packages/browser-fetch|Plain fetch and Cloudflare Browser Run||3 8
S08|G3|4|F17 S02|packages/browser-vm|Our own browser machines: Steel on Zeish||3 8
S09|G3|6|F04 F13|packages/hand-view services/gateway/src/hand-view crates/screend deploy/machine|The live picture of a computer and its time line: screend in the machine, its image, the gateway's end with WebRTC, the picture on the web and the phone||5 8 10
A01|G3|5|F04|services/actors/src/doc|Writing together||3 4 9
A02|G3|3|F04|services/actors/src/appdb|An app's own data||3 4 9
A03|G3|3|F04|packages/app-sdk|What a made app may call||3 9
A04|G3|4|F04|apps/sites|The worker that serves made apps, and takes bad ones down||3 9 15
A05|G3|5|F04|packages/exporters|Word, Excel, PowerPoint, PDF, in and out||3 9
A06|G3|5|F04 F06 F07 F17|apps/extension|The Chrome extension|Extension|8 14
B14|G3|4|F20 F21|packages/blocks/library|Library|Library|4 5 9 10 14
B15|G3|5|F20 F21|packages/blocks/docs|Documents|Doc|9 10 14
B16|G3|6|F20 F21|packages/blocks/sheets|Sheets|Sheet|9 10 14
B17|G3|6|F20 F21|packages/blocks/slides|Slides|Slides|9 10 14
B18|G3|6|F20 F21|packages/blocks/apps|Making apps|AppBuilder|9 10 14
B19|G3|3|F20 F21|packages/blocks/whiteboards|Whiteboards|Whiteboard|9 10 14
B20|G3|4|F20 F21|packages/blocks/dashboards|Dashboards|Dashboard|9 10 14
B21|G3|5|F21|packages/blocks/code|Code: pick a repo, set it up, change it, the pull request and what comes back|Code|8 10 11 14
B22|G3|4|F21|packages/blocks/browser|Watching a browser and taking control|Takeover|8 10 14
B37|G3|6|F21|packages/blocks/computers|Computers: the live screen in a task and on its own page, looking back, terminal and files, taking control, and the list under Tools|Computers Computer ComputerTerminal ComputerControl|8 10 14
B23|G3|4|F20 F21|packages/blocks/designs|Designs and design systems|Design|9 10 14
I03|G3|3|I01|services/gateway/src/compose/g3.ts services/actors/src/compose/g3.ts apps/web/src/compose/g3.tsx|Gate 3 wired||3 8 9 10 15
Q03|G3|4||tests/e2e/g3|Gate 3: make a document, a sheet, an app and a code change, and take over a computer||3 6 8 16

K28|G4|6|F04|packages/swarm|Big jobs: planner, helpers side by side, checker||3 6
R01|G4|5|F04|services/actors/src/room|Shared channels, and guests in them||3 4 5 6 10
R02|G4|5|F04|services/actors/src/base|The base worker behind Records||3 4 10
B26|G4|4|F21|packages/blocks/people|People, roles and invitations|People|5 7 10 14
B27|G4|6|F21|packages/blocks/records|Records, with sales, hiring, stock and guest templates|Records RecordsBoard|10 14
K35|G4|4|F08 F18 K32|packages/parts/phone|The parts of a live screen, drawn for the phone||10 14
M01|G4|5|F08 F10 F14 F18 W02|apps/mobile|The phone app's shell: tabs, sheets and how pages change, themes, every state, one route for each page a block has|PhoneStates|10 14
M02|G4|4|M01|packages/mobile-native|Notices, live activities, sharing into the app, safe keys, what the app stores ask for|PhoneLock|12 14
P01|G4|3|B02|packages/blocks/today/mobile/pages|Phone: Today, watching a helper, Android|PhoneToday PhoneHindi PhoneLive PhoneAndroid|
P15|G4|3|B01|packages/blocks/chat/mobile/pages|Phone: the chat, adding a file|PhoneChat PhoneAttach|
P02|G4|5|B03 B04|packages/blocks/approvals/mobile/pages packages/blocks/tasks/mobile/pages|Phone: your yes and what follows it, tasks, no connection|PhoneApproval PhoneYes PhoneTasks PhoneTask PhoneTasksNext PhoneTasksHindi PhoneOffline|
P03|G4|3|B14 B15 B16|packages/blocks/library/mobile/pages packages/blocks/docs/mobile/pages packages/blocks/sheets/mobile/pages|Phone: Library, documents, sheets|PhoneLibrary PhoneDoc PhoneSheet|
P04|G4|3|B17 B18 B21|packages/blocks/slides/mobile/pages packages/blocks/apps/mobile/pages packages/blocks/code/mobile/pages|Phone: slides, apps, code|PhoneSlides PhoneApp PhoneCode|
P05|G4|3|B25 B27|packages/blocks/rooms/mobile/pages packages/blocks/records/mobile/pages|Phone: channels, customers|PhoneChannel PhoneRecords|
P06|G4|3|B05 B08|packages/blocks/helpers/mobile/pages packages/blocks/schedule/mobile/pages|Phone: helpers, one helper, schedule|PhoneHelpers PhoneHelper PhoneSchedule|
P07|G4|4|B06 B07 B24 B36|packages/blocks/connections/mobile/pages packages/blocks/settings/mobile/pages packages/blocks/tools/mobile/pages packages/blocks/memory/mobile/pages packages/blocks/privacy/mobile/pages packages/blocks/devices/mobile/pages|Phone: connections, settings, tools, memory, privacy, devices|PhoneConnections PhoneSettings PhoneTools PhoneMemory|
P14|G4|2|B12 B13|packages/blocks/welcome/mobile/pages packages/blocks/sign-in/mobile/pages|Phone: first visit, signing in|PhoneWelcome PhoneSignIn|
P08|G4|2|B22|packages/blocks/browser/mobile/pages|Phone: taking control of a browser|PhoneTakeover|
P09|G4|4|B32 K35|packages/blocks/live-screens/mobile/pages|Phone: live screens|PhoneLiveCab PhoneLiveAlarm PhoneLiveAsk PhoneLiveNight PhoneLiveWhy|
P10|G4|4|B09 B10 B11 B26|packages/blocks/search/mobile/pages packages/blocks/usage/mobile/pages packages/blocks/activity/mobile/pages packages/blocks/people/mobile/pages|Phone: search, limits, activity, people|PhoneSearch PhoneUsage PhoneActivity PhonePeople|
P12|G4|4|B37|packages/blocks/computers/mobile/pages|Phone: computers, watching one, taking control|PhoneComputers PhoneComputer PhoneComputerControl|
P13|G4|3|B38 C08|apps/mobile/src/menu packages/blocks/brief/mobile/pages packages/speech/phone|Phone: the menu, the brief, talking to it|PhoneMenu PhoneBrief PhoneTalk|
D01|G4|3|F13|crates/folders|Folders the person allowed||3 8
D02|G4|5|D01|crates/companion services/gateway/src/companion|The companion and the gateway's end of its line: pairing, commands||3 5 8
D07|G4|4|D02|crates/companion-setup|The companion on Mac, Windows and Linux: small, started by itself, updated only from a signed file||3 8
D03|G4|3|F13|crates/local-models|Models on the person's own computer||3 7 8
D04|G4|5|F13|crates/screen|Seeing and using the screen||3 8
D05|G4|5|D07 W01 F06|apps/desktop|The desktop app, and its quick box|QuickBox|8 14
D06|G4|3|D02 F17|packages/sandbox-companion|The companion as a computer driver||3 8
X01|G4|3|F04|packages/skills|Skills||3 11
X02|G4|4|F04|packages/plugins|Plugins: installing, permissions, updates||3 11
X03|G4|4|F04|packages/scanner|The scanner, and taking things back||3 11
I04|G4|3|I01|services/gateway/src/compose/g4.ts services/actors/src/compose/g4.ts apps/web/src/compose/g4.tsx apps/mobile/src/compose/g4.tsx|Gate 4 wired, the phone and the desktop with it||3 8 10 14 15
Q04|G4|4||tests/e2e/g4|Gate 4: a team, two phones and an 8-hour job||3 6 8 10 14 16

E01|G5|4|F04|packages/sso|Company sign-in||13
E02|G5|3|F04|services/gateway/src/scim|The company's directory||13
E03|G5|5|F04|packages/retention|Keeping, holding and deleting: a person, a workspace, everywhere||3 4 13
E04|G5|2|F04|packages/siem|Sending the log out||13
E05|G5|4|F04|services/gateway/src/public-api|API keys, and Wiglaf as an MCP server||5 13
E06|G5|4|F04|packages/billing|Plans, seats, and what happens at a limit||7 13
E07|G5|3|F04|packages/portability|Bringing chats in, taking everything out||13
K30|G5|5|F04|packages/workflow|The workflow engine||3 4 10
K33|G5|4|F04|services/gateway/src/agui|The door for AG-UI, and A2UI screens that come in||5 11 14
B29|G5|4|F21|packages/blocks/marketplace|The marketplace: finding a tool, and offering one|Marketplace|10 11 14
B30|G5|5|B03 F20 F21|packages/blocks/email|The email page|Inbox|10 11 14
B31|G5|5|F21|packages/blocks/workflows|Workflows|Workflow|10 14
B33|G5|4|F20 F21|packages/blocks/motion|Short films made of scenes|Film|9 10 14
B34|G5|5|F20 F21|packages/blocks/company|The company's page: sign-in, directory, keeping, the log, rules for everyone, API keys|Company|5 10 13 14
B35|G5|3|F21|packages/blocks/billing|Plan, seats and bills|Billing|7 10 13 14
P11|G5|4|B19 B20 B23 B29 B30 B31 B33 B34 B35|packages/blocks/email/mobile/pages packages/blocks/whiteboards/mobile/pages packages/blocks/dashboards/mobile/pages packages/blocks/designs/mobile/pages packages/blocks/motion/mobile/pages packages/blocks/workflows/mobile/pages packages/blocks/marketplace/mobile/pages packages/blocks/company/mobile/pages packages/blocks/billing/mobile/pages|Phone: mail, and everything else to look at|PhoneMail PhoneViewer|
C04|G5|2|F04 F17|services/gateway/src/channels/discord|Discord||12
C05|G5|3|F04 F17|services/gateway/src/channels/email|Email as a channel||12
C06|G5|3|D02 F04 F17|crates/imessage services/gateway/src/channels/imessage|iMessage through the person's Mac||8 12
C07|G5|5|F04 F17|packages/voice|Talking back and forth||7 12
C03|G5|3|F04 F17|services/gateway/src/channels/whatsapp|WhatsApp, only for numbers in the countries where Meta allows assistants||12
L01|G5|4|F06 F07 F10|apps/landing|The website|Landing LandingMore LandingPrices|7 14
L02|G5|2|F07|apps/docs|Help pages, and writing to us||14
I05|G5|3|I02 I03 I04|services/gateway/src/compose/g5.ts services/actors/src/compose/g5.ts apps/web/src/compose/g5.tsx apps/mobile/src/compose/g5.tsx|Gate 5 wired, and nothing left that isn't||3 13 14 15
Q05|G5|4||tests/e2e/g5|Gate 5: a company joins, and one person leaves||5 10 11 13 16

O01|G6|5|F04 F07 F10|apps/desk|The staff desk: stop and restart a workspace, take a page or a plugin down, answer reports. Never content||5 11 13 15
H01|G6|6|I05|tests/security|Attacking it||3 4 5 6 7 8 11 15 16
H02|G6|4|I03|tests/load|Many people at once||15 16
H05|G6|4|I02|deploy/cluster|Three machines, new versions without a break||15
H06|G6|3|I02|deploy/backup|Backups that come back. Tried on the real images as soon as I02 is in||4 15
H07|G6|2|I03|tests/cost|What it costs, and what a stranger can cost us||7 15 16
H08|G6|3|I03|tests/live|The main path with real accounts. Waits for keys||15 16
H09|G6|3|K18|services/evals|The nightly check of how well the AI does||6 14 15 17
H10|G6|5|I05|tests/a11y|The whole app: keyboard, screen readers, both themes, Hindi, right to left||14 16
N01|G6|5|F04 F21|services/actors/src/live packages/blocks/live services/actors/src/compose/live.ts|Live control||8 10 14 18
N02|G6|4|F04|services/gateway/src/agents-api services/gateway/src/compose/agents-api.ts|Agents for other developers||5 18
`.trim().split('\n').filter(Boolean);

const words = (x) => (x ? x.split(' ').filter(Boolean) : []);
const packets = rows.map((row) => {
  const [id, gate, weight, needs, owns, title, screens, read] = row.split('|');
  return { id, gate, title, weight: Number(weight), needs: words(needs), owns: words(owns), tests: `tests/packets/${id}`, screens: words(screens), read: words(read).map(Number) };
});
const add = (p, ...ids) => { p.needs = [...new Set([...p.needs, ...ids])]; };
const isBlock = (p) => p.owns.some((o) => /^packages\/blocks\/[^/]+$/.test(o));
const inGate = (gate) => packets.filter((p) => p.gate === gate && !/^(Q\d+|I\d+|K18)$/.test(p.id)).map((p) => p.id);

for (const p of packets) {
  if (isBlock(p)) add(p, 'F09', 'F16', 'F17');                                    // the kit, Lantern Events to draw, and the suite that every block runs
  if (/^P\d/.test(p.id)) { add(p, 'F08', 'F09', 'F18', 'M01'); p.read = p.id === 'P08' || p.id === 'P12' ? [8, 10, 14] : [10, 14]; }
}
// I packets put a whole gate together. I01 also takes the ground floor, apart from the phone's picture check.
add(packets.find((p) => p.id === 'I01'), ...inGate('G0').filter((id) => id !== 'F18'));
for (const p of packets.filter((x) => /^I\d/.test(x.id))) add(p, ...inGate(p.gate));
// A gate's story runs on the wired app, up to its own gate. It doesn't wait for the story before it, and nothing waits for K18, which needs a real key.
for (const p of packets.filter((x) => /^Q\d/.test(x.id))) add(p, ...packets.filter((i) => /^I\d/.test(i.id) && i.gate <= p.gate).map((i) => i.id));

// F02 writes the first index.ts of every package: its create function with the whole type, and a body that says "not built: K05".
// Each folder in CREATED_BY needs its package.json and README.md beside that door, or check:packages and the type check of the folder refuse it.
packets.find((p) => p.id === 'F02').once = [
  'packages/*/src/index.ts',
  'crates/core/src/generated.rs',
  'packages/*/package.json',
  'packages/*/README.md',
  'packages/connectors/*/package.json',
  'packages/connectors/*/README.md',
  'packages/connectors/*/src/index.ts',
  'services/gateway/package.json',
  'services/gateway/src/auth/index.ts',
  'services/gateway/src/channels/*/index.ts',
  'services/actors/package.json',
  'services/actors/src/quota/index.ts',
  'apps/sites/package.json',
  'apps/sites/src/index.ts',
];

const note = 'Gates are an order of merit, not a wall: a packet may start as soon as everything it needs is merged. Made by make-packets.mjs.';
fs.writeFileSync(new URL('packets.json', import.meta.url), `${JSON.stringify({ note, packets }, null, 1)}\n`);
console.log(`${packets.length} packets`);
