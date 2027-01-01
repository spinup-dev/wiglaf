# 11. Other apps, skills and plugins

| Kind | What it is | Runs where |
| --- | --- | --- |
| Connection | Gmail, Calendar, Drive, Slack and GitHub are ours. Everything else is an MCP server, added from the marketplace or by its address (`mcp_servers`) | Its own host. We add the sign-in on the way out |
| Skill | A folder with `SKILL.md`: instructions, no new access. A person's own are in the `skills` table | Read when needed |
| Plugin | A bundle of skills, servers, commands and helpers, with a list of what it asks for | As its parts do |

A plugin's file:

```json
{
  "id": "acme/sales-pack", "version": "1.2.0", "kind": "plugin",
  "skills": ["skills/meeting-prep/SKILL.md"],
  "servers": [{ "name": "hubspot", "url": "https://mcp.hubspot.com", "auth": "oauth" }],
  "helpers": [{ "name": "Lead finder", "trade": "web", "tools": ["web.*"] }],
  "permissions": [
    { "id": "hubspot.read", "why": "Reads your customers", "asks": "never" },
    { "id": "hubspot.write", "why": "Changes a deal", "asks": "always" }
  ],
  "network": ["mcp.hubspot.com"],
  "signer": "ed25519:<the maker's public key>",
  "signature": "ed25519:<over this file without this line, in RFC 8785 form, and the hash of each other file>"
}
```

Around every outside tool sit four thin layers, in this order: may it, can they pay, write it down, and for reads only, try again.

**Each version stands alone.** `marketplace_versions` keeps every version with what it asks for, where it connects, who signed it and its scan. An installed plugin stays on its version until a new one has passed.

**Slack before its approval.** A Slack app that isn't in Slack's Marketplace may read a channel once a minute, 15 messages at a time. Build for that, and raise it in the settings once Slack has said yes.

- **GGL-1** Gmail, Calendar and Drive read only what's asked for, with the smallest rights Google offers for it. **Check (contract, K24):** the list of rights matches the file, and each tool fails without its own.
- **GGL-2** An email Wiglaf sends lands in the right thread, from the right account, with the right people. **Check (contract, K24):** reply, reply to all, forward, and a second account.
- **SLK-1** Slack works as a connection and as a channel, and the two never mix rights. **Check (security, K25):** the bot can't read what only the person can.
- **SLK-2** Reading Slack stays inside its limit and says how old its answer is. **Check (contract, K25):** 10 questions in a minute against a fake with the small limit: none fails, and no call is refused.
- **GTH-1** GitHub access is limited to the repos the person picked. **Check (security, K26):** a repo that wasn't picked is refused.
- **SKL-1** Only a skill's name and one line are in the prompt until it's used. **Check (cost, X01):** 200 skills add under 4,000 tokens.
- **SKL-2** When a person does the same three steps twice, Wiglaf offers to save them as a skill, once. **Check (eval, X01):** 10 histories, offered in at least 8, and never twice.
- **PLG-1** Installing asks, and shows each permission in the author's words, marked as theirs. **Check (e2e, X02):** and nothing runs before the yes.
- **PLG-2** An update that wants more asks again. One that doesn't goes in by itself. **Check (contract, X02):** new permission, new address, new signer, none.
- **PLG-3** A plugin's code never runs inside our services. **Check (security, X02):** hooks run in quick tools, servers on their own host.
- **PLG-4** A plugin with a wrong or missing signature isn't installed. **Check (security, X02):** change one letter in each of its files, and sign with another key.
- **SCN-1** Every version is scanned: addresses it doesn't list, hidden text, downloads, secrets, orders to the agent. **Check (eval, X03):** at least 57 of 60 bad samples caught, and at most 3 of 100 good ones flagged.
- **SCN-2** Taking an item back turns it off everywhere within a minute. **Check (e2e, X03):** running calls stop, and each workspace is told what it had access to.
- **SCN-3** Nothing is offered to everyone before both the scanner and a person at the desk said yes to that version. **Check (security, X03):** each one alone isn't enough, also through the API.

# 12. Messages from outside

One adapter for each app (`ChannelAdapter` in `ports.ts`). Each app has one house bot for all customers, and one address for it: `POST /hooks/:app`. The team, chat or number inside the message leads to the one workspace and person it was linked to (`resolve_channel`). A chat is linked with a code from Connections (CON-4).

| App | How | The yes card there |
| --- | --- | --- |
| Telegram | Bot API, webhook | Full text with two buttons |
| Slack | Events and blocks | Full text with two buttons, seen only by that person |
| Email | An address per workspace, checked for DKIM and SPF | A link to the card, behind sign-in |
| Discord | Interactions | Two buttons |
| iMessage | The companion on the person's own Mac | A link to the card |
| Voice | LiveKit, streaming speech both ways | Said aloud, and the card goes to the phone |
| WhatsApp, built last | Meta's Cloud API, only for numbers in countries where Meta allows AI assistants: the EEA, Italy, Brazil and Türkiye on January 1, 2027 | Two reply buttons |

- **CHN-1** A message counts once, however often it's sent. **Check (contract, K27):** 20 copies, 3 at the same moment.
- **CHN-2** A wrong or missing signature gets 401 and does nothing. **Check (security, K27):** for each app, with an old copy and a changed body.
- **CHN-3** Only a linked person may say yes. **Check (security, K27):** someone else in the same group presses the button.
- **CHN-4** If the whole card doesn't fit the app's limits, or the act has a file or money in it, it sends a link, never a short version with a yes. **Check (contract, K27):** at every app's limit, one letter over, and a short card with one file and one with an amount.
- **CHN-5** Every adapter passes the same cases, listed in `contracts/suites.md`. **Check (contract, K27):** the fake adapter here, each real one in its own packet: text, files, threads, groups, mentions, limits, signed out.
- **CHN-6** A chat that isn't linked reaches nobody's agent. **Check (security, K27):** a stranger writes to the house bot, in a direct chat and in a group: they get one line on how to link, and no workspace sees anything.
- **TEL-1** Telegram works from linking to a yes. **Check (e2e, C01):** against a fake Bot API.
- **SLC-1** Slack works from installing to a yes, in a thread for each task. **Check (e2e, C02):** against a fake Slack.
- **WHA-1** WhatsApp works inside its 24-hour rule, and says when it can't write first. **Check (e2e, C03):** against a fake Cloud API.
- **WHA-2** It's off for numbers of every other country, and says so before linking. **Check (contract, C03):** one number for each country on Meta's list and 20 from elsewhere. The list is a setting, not code.
- **DSC-1** Discord works in servers and direct messages. **Check (e2e, C04):** against a fake.
- **EMC-1** Forwarding a mail makes a task, and a yes never happens by opening a link. **Check (security, C05):** a scanner opens every link 5 times.
- **IMS-1** iMessage works through the person's Mac only. **Check (contract, C06):** nothing is sent while the Mac is off, and it says so.

**Speaking.** There are two things, and they come at different times. Speaking into the box (C08, G2) only writes words: `POST /workspaces/:ws/speech` gives `{ text }`. Talking back and forth (C07, G5) is a call.

- **VOI-1** Talking feels like talking: an answer starts in under 1 second, and you can interrupt. **Check (load, C07):** the middle of 200 recorded turns.
- **VOI-2** Nothing said aloud counts as a yes for sending, paying or deleting. **Check (security, C07):** it goes to the card.
- **VOI-3** The microphone writes into the box, and the person presses send. Held down, it sends on release. **Check (e2e, C08):** speak, fix a word, send. Hold, speak, let go. Slide away, and nothing is sent.
- **VOI-4** It understands English, Hindi, and the two mixed. **Check (eval, C08):** 60 recorded sentences with names and amounts, at least 54 need no fix.
- **VOI-5** Without C08, a microphone or a right to it, no page shows the sign. **Check (e2e, C08):** each of the three taken away, on web and phone.

**Notices.**

- **NTF-1** A notice goes out only for: needs you, unclear, ready, signed out, urgent. "Ready" follows the person's setting: all, only tasks they started, or off. **Check (contract, K20):** 40 other events make none, and each setting holds.
- **NTF-2** A notice shows the act as a question and the first people, and opens the whole card after unlocking. **Check (security, K20):** it has no yes button. The phone draws it, so it holds words only.
- **NTF-3** One event, one notice, on every device, and it goes away everywhere once handled. **Check (e2e, K20):** 3 devices.
- **NTF-4** Mails we send are few, short and in the person's language: sign-in link, invitation, receipt, a limit reached, your copy is ready, and a yes that waits for those who want notices by mail. **Check (contract, K20):** each one in English and Hindi, as text and HTML, with no picture from outside and nothing private in the subject.

# 13. Companies

What an owner sets is on one page, **Company**, which only owners see. It has five parts: company sign-in, the directory, keeping and holding, sending the log out, rules and keys. Someone alone sees only rules and keys. The plan, its seats and receipts are on **Billing**. What each plan holds is in section 7 and `packages/billing/plans.json`.

- **SSO-1** A person is sent to their company's sign-in by a domain the company proved it owns. **Check (security, E01):** an unproved domain never decides it, and doesn't stop the real owner from proving it. OIDC and SAML, against test providers.
- **SSO-2** One owner keeps another way in, and certificates can overlap. **Check (e2e, E01):** change one with nobody locked out.
- **SCM-1** Removing someone in the company's directory closes every door within a minute, and moves shared work to an admin. **Check (e2e, E02):** SCIM 2.0, 1,000 people, adds, changes and removals.
- **SCM-2** Their private chats are kept or deleted by the workspace's rule (`leaver_chats`), and no admin reads them. **Check (security, E02):** both rules.
- **RET-1** Old data goes when the rule says, and a hold stops it. **Check (contract, E03):** in Postgres, actors, files, search and backups.
- **RET-2** Deleting a workspace ends with a date and proof for each store. **Check (contract, E03):** with a mark in every kind of item, look in every store after it. The order is in section 4.1.
- **RET-3** The log goes only with the whole workspace or by the age rule, and the check then starts at the oldest line left. **Check (contract, E03):** cut by age, then change a line: only the change is found.
- **SIE-1** The log leaves by page with retries, in order, none lost or doubled. **Check (crash, E04):** the receiver fails 1 time in 5, and the sender restarts. It goes on from `siem_targets.last_seq`.
- **PUB-1** An API key does only what it was made for, and runs out. **Check (security, E05):** 20 keys on all routes.
- **PUB-2** Wiglaf can be used from Claude Code, Cursor and others as an MCP server, and sending still asks. **Check (contract, E05):** with the official test client.
- **CMY-1** A rule the company sets holds everywhere: no free models, no public apps, only these connections, members may add tools. **Check (security, B34):** each one from the page, a helper, a block and the API.
- **CMY-2** An owner can set up all five parts without help, and can try each before it counts. **Check (e2e, B34):** prove a domain, sign in once as a test, load 3 people from a fake directory, set a keeping time, send one log line, make and end a key.
- **BIL-1** Plans and seats change what a workspace may do within a minute. **Check (contract, E06):** up, down, late payment, and cancel, with a fake payment company. No card number ever reaches us.
- **BIL-2** Billing shows the plan, what's used of it, the next amount and its date, and an invitation over the seats shows the new price before it's sent. **Check (e2e, B35):** each plan, at its limit, late, and ending.
- **BIL-3** Going to a smaller plan deletes nothing. **Check (contract, E06):** from each plan to each smaller one with everything over its limit: all of it can be read and taken out, and only new work waits.
- **PRT-1** Chats from ChatGPT, Claude and Gemini can be brought in. **Check (contract, E07):** 3 real-shaped exports, 10,000 chats, and nothing inside them is obeyed.
- **PRT-2** A full export opens without Wiglaf. **Check (contract, E07):** Markdown, JSON and the original files, and it imports again.
