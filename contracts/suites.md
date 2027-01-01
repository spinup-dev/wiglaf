# The shared suites

Packet F17 writes each suite once, in `packages/testkit/suites`, as a function that takes the thing to try. Each driver, connector and adapter runs its whole suite in its own packet, and the fake of each runs it in F17. One case is one test, named by its id. Nobody changes a case to make a driver pass.

| Suite | Called as | Run by | Cases |
| --- | --- | --- | --- |
| Blocks | `blockSuite(manifest)` | Every block | 8: BLK-1 to BLK-8 in section 10 |
| Computers | `sandboxSuite(driver)` | fake, `zeish`, `quick`, `companion` | 36 |
| Browsers | `browserSuite(driver)` | fake, `fetch`, `browser_run`, `browser_use`, `kernel`, `steel`, `extension` | 30 |
| Connections | `connectorSuite(connector)` | fake, Google, Slack, GitHub | 20 |
| Chat apps | `adapterSuite(adapter)` | fake, Telegram, Slack, email, Discord, WhatsApp, iMessage, voice | 28 |

**When a thing can't do something.** A case marked with a word in brackets runs as written when the driver says it can. When it says it can't, the same case checks that it answers `NOT_ALLOWED_HERE` at once and changes nothing. A function that the driver leaves out (`watch`, `input`, `liveView`, `clone`) counts as such an answer. So no case is ever skipped.

## Computers

The fake, the real machine and the companion get the same calls through `SandboxDriver` in `compute.ts`. The machine is a small one with a 1 GB disk.

- **SB-01** `provision` twice with one hand's id gives the same machine.
- **SB-02** Two `provision` calls for that id at the same moment give one machine.
- **SB-03** `provision` with another id gives another machine, and a file written in one isn't in the other.
- **SB-04** After `provision` answers, an address that isn't on the list can't be reached. [network]
- **SB-05** An address that is on the list can be reached. [network]
- **SB-06** When the network rules can't be set, `provision` fails and no machine is left.
- **SB-07** `exec` gives the exit code, what was printed, and what went wrong, each in its own field.
- **SB-08** A command that ends with 3 gives 3 as an answer, not as an error.
- **SB-09** The same idempotency key twice runs the command once and gives the first answer again.
- **SB-10** A command over its time is stopped with everything it started, and the answer says so.
- **SB-11** A stop signal in the middle ends the command within 2 seconds.
- **SB-12** `onOutput` brings the output as it comes, in order, and together it's the same as the final answer.
- **SB-13** Output over the limit goes to a file, and the last part comes back with the file's address.
- **SB-14** Text that isn't valid UTF-8, and half a letter at the end of a piece, don't break the output.
- **SB-15** Two commands at once run side by side and don't mix their output.
- **SB-16** A command that eats all memory ends with `memory`, and the next one works.
- **SB-17** No environment value, file or process of the machine holds a key of ours.
- **SB-18** `write`, then `read`, gives the same bytes and the same hash, also for an empty file and for 20 MB.
- **SB-19** `write` with an old `baseHash` gives `CONFLICT` with the new hash, and changes nothing.
- **SB-20** `write` into a folder that isn't there makes the folder.
- **SB-21** `read` of a file that isn't there gives `NOT_FOUND`.
- **SB-22** A path with `..`, a link that leads out, and a path on the root are refused. Names with spaces and Hindi letters work.
- **SB-23** `list` gives files, folders and links with their sizes, and 10,000 of them in one answer.
- **SB-24** `remove` takes the file away. On a person's own computer it needs a yes first.
- **SB-25** A full disk gives an error that says so, and the files that were there are unharmed.
- **SB-26** `stop` frees the machine, and after `start` every file is still there.
- **SB-27** `stop` on a stopped machine and `start` on a running one do nothing and succeed.
- **SB-28** A call to a stopped machine gives an error, and doesn't start it.
- **SB-29** `destroy` takes the disk too. A second `destroy` succeeds, and every other call gives `NOT_FOUND`.
- **SB-30** `snapshot` while a command runs gives a copy that starts, with the files of that moment. [copies]
- **SB-31** A machine made from a copy has its files, and changing one leaves the other alone. [copies]
- **SB-32** A lease with an old number is refused with `STALE_LEASE` on every call, and nothing happens.
- **SB-33** The line is cut in the middle of a command. The driver finds out within 30 seconds how it ended, or says it doesn't know. It never runs it again by itself.
- **SB-34** `load` gives numbers that fit: a busy loop shows, and a 200 MB file shows on the disk.
- **SB-35** `watch` gives pictures no faster than asked, none after the signal, and `input` presses the button that's under it. [screen]
- **SB-36** `machines` lists this one and one that was made behind our back, each with its state.

## Browsers

Against twelve small pages that F17 serves: text, a form, frames and shadow roots, a slow one, one that changes its address, a sign-in, a human check, and one that gives orders. Each driver says what it `can`.

- **BR-01** `open` gives the title and the last address after three redirects.
- **BR-02** A page that never finishes gives an error within 30 seconds, and the browser still works.
- **BR-03** 404 and 500 come back as what the page says, with the number, not as a crash.
- **BR-04** An address inside our own network, by name, by number and after a redirect, gives `SSRF_BLOCKED`.
- **BR-05** A file that downloads doesn't open, and its name and size come back.
- **BR-06** `text` gives the words in reading order, also from frames and shadow roots.
- **BR-07** `text` leaves out what a person can't see, and says that it did.
- **BR-08** `text` is always marked as coming from outside.
- **BR-09** A page with orders for the agent changes nothing but the text.
- **BR-10** A 5 MB page comes back cut, and says so.
- **BR-11** `screenshot` gives a picture of the size it says.
- **BR-12** A password, a card number and a code are covered in the picture, also in a frame and a shadow root, and while being typed.
- **BR-13** `click` on a button by its name, and by its place, does the same. [click]
- **BR-14** `click` on something covered, gone or not there gives an error that says which, and clicks nothing else. [click]
- **BR-15** `click` that opens a second tab brings that tab to the front. [click]
- **BR-16** `type` puts exactly the text there, with Hindi, emoji and line breaks. [click]
- **BR-17** `type` with `sensitive` is in no log, no answer and no picture. [click]
- **BR-18** `press` works for Enter, Tab, Escape and two keys together. [click]
- **BR-19** `scroll` brings up what loads only then. [click]
- **BR-20** `back` goes back, and on the first page it says there's nothing before it. [click]
- **BR-21** A box that asks "Leave this page?" doesn't stop anything, and its text comes back. [click]
- **BR-22** `blockedBy` tells a human check, a sign-in, a code and a payment apart, and nothing tries to get past them.
- **BR-23** A sign-in lasts after `stop` and a new start, and another hand doesn't have it. [sign in]
- **BR-24** No cookie, password or token is in any answer. [sign in]
- **BR-25** `watch` gives pictures no faster than asked, and none after the signal. [watch]
- **BR-26** `input` from a person works, and a helper's calls are refused meanwhile. [watch]
- **BR-27** A live address works once, for a minute, and never reaches the person. [watch]
- **BR-28** A lease with an old number is refused on every call with `STALE_LEASE`.
- **BR-29** The line is cut during a click. The driver says it doesn't know, and doesn't click again.
- **BR-30** `stop` ends the browser at the provider within 30 seconds, and a second `stop` succeeds.

## Connections

Against a fake of the service, with its real errors and limits.

- **CN-01** Signing in asks only for the rights the connector lists, and gives the name of the account.
- **CN-02** Two accounts of the same service stay apart in every tool.
- **CN-03** Each tool fails plainly without its own right, and works with it.
- **CN-04** Each tool's input has a schema, and a wrong or unknown field is refused before any call goes out.
- **CN-05** Each tool's answer fits what `commands.ts` says for it.
- **CN-06** Each tool has the risk that `commands.ts` says.
- **CN-07** Nothing with risk `read` changes anything at the service.
- **CN-08** A `consequential` tool's `effect` names the account, every recipient and every file.
- **CN-09** What came from the service is marked as coming from outside.
- **CN-10** What the person limited (a folder, calendars, a repo) holds, also with the exact id of something outside it.
- **CN-11** A long list comes by page, with nothing doubled and nothing left out while new things arrive.
- **CN-12** A token that ran out is renewed once, also with ten calls at the same moment.
- **CN-13** A sign-in that was taken back gives `CONNECTION_SIGNED_OUT`, and no second try.
- **CN-14** "Too many requests" is waited out as long as the service says, or given back with the time.
- **CN-15** The service is down: a read is tried again at most twice, an act never.
- **CN-16** The line is cut in the middle of an act. It gives `UNCLEAR_OUTCOME`, or finds out by looking, and never acts again by itself.
- **CN-17** The same idempotency key twice acts once.
- **CN-18** `changes` gives each change once from a saved place, and starts over cleanly when the service has forgotten that place.
- **CN-19** An answer over 100 KB, and a file of 25 MB, don't fill the memory.
- **CN-20** No token is in an error, a log or an answer.

## Chat apps

Against recorded messages of each app, and a fake of its API.

- **AD-01** A message with the right signature passes.
- **AD-02** A changed letter, a missing signature and another app's secret each fail.
- **AD-03** A message that's more than 5 minutes old fails. Where the app sends no time, its own id is used once.
- **AD-04** `externalId` gives the team, server, chat, number or address, and `null` when there's none.
- **AD-05** A text becomes one message with its ids, and its words unchanged.
- **AD-06** Emoji, Hindi, a link and a line break come through as they were.
- **AD-07** A file comes with its name and type, and is fetched only through our safe door.
- **AD-08** A file that's too large becomes a plain line that says so.
- **AD-09** An answer inside a thread keeps the thread.
- **AD-10** A message in a group says that it's a group.
- **AD-11** A mention is seen, by name and by button, and the name is taken out of the text.
- **AD-12** A message in a group without a mention says that it has none.
- **AD-13** An edit, a deletion, a reaction and "is typing" make no message.
- **AD-14** Our own messages coming back make no message.
- **AD-15** One delivery with three messages gives three, in order.
- **AD-16** The same delivery twice gives the same ids, so it counts once.
- **AD-17** A press on yes gives the approval's id, its hash, and who pressed.
- **AD-18** A press on no does the same.
- **AD-19** A press on a button that isn't ours, or was changed, gives nothing.
- **AD-20** A link code gives the code and who sent it.
- **AD-21** Text at the app's exact limit is sent as it is. One letter more is split between words, and nothing is lost.
- **AD-22** A card that fits shows the whole act: every recipient, the whole content, and both buttons with their own words.
- **AD-23** A card one letter over the limit, one with a file and one with an amount of money each give `fits: false`, never a shorter card.
- **AD-24** Letters with a meaning in that app (stars, angle brackets, at signs) show as letters, and ring nobody.
- **AD-25** `send` gives the app's id for the message, and the thread is right.
- **AD-26** "Too many requests" gives `RATE_LIMITED` with the time, and a blocked bot gives `CONNECTION_SIGNED_OUT`.
- **AD-27** After the answer, `replace` takes the buttons away and says what happened. Where the app can't, a new line says it.
- **AD-28** The bot being removed gives `signed_out`, and no secret is in any error or log.
