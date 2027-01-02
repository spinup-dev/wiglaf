# W02, a second look

What was tried on `packages/client`. Each fault has a failing test beside this file, and the comment over it names the rule. What held is in `holds.test.ts` and `holds.spec.ts`. Commands run from the repo root. `F=tests/packets/W02/found` stands for the folder, and `B` for the browser, one run at a time, in bash:

`B="env PACKET=W02 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts"`

**[app]** marks what a person can meet in the first web app.

## Serious: one person's or one workspace's things reach another

- **[app]** Signing out without a connection, then the page is loaded again with one, `pnpm exec vitest run $F/missed.test.ts -t "does not open as the person"`: it opens as the person who signed out, with everything they have. The session's cookie still stands, and after a reload nobody knows that it should have ended. The same happens when the tab is closed before the request to sign out has left. What mends it has to outlive the tab, and may not end the session of somebody who signed in since.
- **[app, with two tabs]** The same, with a second tab open, `pnpm exec vitest run $F/missed.test.ts -t "second tab"`: the second tab goes on as that person, writes new words onto the emptied device, and sends them once there's a line.
- **[app, with two workspaces]** A page that saves as it closes, or after a pause, while the person switches, `$B $F/missed.spec.ts -g "editor saves|makes late"`: what was typed in the first workspace is sent to the second one, which takes it and keeps it. `run()` and `send()` look up the open workspace when they're called, and the client is in the second one before React has taken the first page away.

## Faults: words that are lost

- **[app, with two workspaces]** Words that wait without a connection, then a switch, `$B $F/missed.spec.ts -g "words that waited"`: they're deleted, and nobody is told. `send()` is refused, but the provider takes the composer away in the same moment. An `error` event comes only for what a closed tab wrote. The same is true after the 5 seconds of a slow switch, and when somebody is taken out of a workspace.
- **[app]** The app is closed and opened again without a connection while words wait, `pnpm exec vitest run $F/missed.test.ts -t "shows what waits"`: `useWaiting()` is empty until the line is back, so the words look lost and are written a second time. Then both go out.

## Faults: the rest

- **[app]** A line that dies without a word, such as behind a router that forgot it, while nobody presses anything, `pnpm exec vitest run $F/missed.test.ts -t "line is dead"`: after an hour the page still says `online`, and shows the old list as `ready`. An answer or a card that came meanwhile isn't seen. The client knows when its token ends, and doesn't use it.
- **[app, with two tabs]** Signing out in one tab, and an event in the other before its line ends, `$B $F/missed.spec.ts -g "writes nothing back"`: the list is on the device again. It stays there when both tabs are closed then, until the next start with a connection.
- **[app]** A browser whose database doesn't work, `pnpm exec vitest run $F/missed.test.ts -t "database does not work"`: `createClient()` throws the browser's own error, so the app doesn't open at all, and nobody gets to the sign-in page either.
- A workspace that was made or joined since the line began, `pnpm exec vitest run $F/missed.test.ts -t "was made, or joined"`: `switchTo()` says `NOT_FOUND`, for up to 15 minutes.
- **[app, with two workspaces]** Another workspace, or the first one again, pressed while the last words go out, `pnpm exec vitest run $F/missed.test.ts -t "change their mind"`: the last press is passed over, and the person lands in the one they pressed first.
- **[app, with two workspaces]** A double press on a workspace, `pnpm exec vitest run $F/missed.test.ts -t "in the background"`: a workspace that nobody sees stays behind and asks the server 324 times an hour, also after signing out, until the tab is closed. It never opened a line or showed an event.
- Signing out is pressed again after the store refused the first time, `pnpm exec vitest run $F/missed.test.ts -t "pressed again"`: it says that it worked, and the person is still on the device. Without a connection the next start opens as them.
- Another person is signed in at the next start and the client never saw the session end, `$B $F/missed.spec.ts -g "caches"`: their rows go, but the caches and the two storages keep what signing out would have emptied. Nothing puts pictures there yet.

## What held

- Signing out with an answer, a word, a read and an upload under way, with and without a connection, `pnpm exec vitest run $F/holds.test.ts -t "under way at once"`: nothing on the device, in an answer or in an event.
- The same on a page, with all storages, caches and cookies, `$B $F/holds.spec.ts -g "answer streams"`: nothing is left.
- A picture of the page's whole memory 5 minutes after signing out, `$B $F/holds.spec.ts -g "memory"`: no list is in it. See the limits for the name.
- A session that's ended on another device during an answer, `pnpm exec vitest run $F/holds.test.ts -t "another device"`: everything is empty within 10 seconds.
- Twenty switches there and back, `pnpm exec vitest run $F/holds.test.ts -t "back and forth"`: one line, each event once, none from the other workspace.
- A tab that's killed at 13 moments after a press, `pnpm exec vitest run $F/holds.test.ts -t "tab is killed"`: the word is done once. Only in the first moments, before it's on the device, it may be lost.
- A word that's refused while two tabs have it, `pnpm exec vitest run $F/holds.test.ts -t "two tabs had it"`: told once, and nothing stays behind.
- A yes while the line breaks, `pnpm exec vitest run $F/holds.test.ts -t "says yes once"`: once after a minute, never after two, and then it's `UNCLEAR_OUTCOME`.
- Sharing, deleting and a yes on a page while the line breaks for five minutes, `$B $F/holds.spec.ts -g "never seen as done"`: never `done`, and nothing goes out later.
- An upload and a switch, `pnpm exec vitest run $F/holds.test.ts -t "uploads to"`: it stays with the first workspace.
- 200 parts with one read, 50 events for something nobody shows, `$B $F/holds.spec.ts -g "200 parts"`: one question, each part drawn for loading and ready, and none for the 50.
- A part that comes and goes 100 times, `$B $F/holds.spec.ts -g "comes and goes"`: no question until something changed.
- A command pressed after its part has gone, and a listener that throws, `$B $F/holds.spec.ts -g "has gone|throws"`: done once, no warning, and the others hear everything.
- The size, `pnpm exec vitest run $F/holds.test.ts -t "weighs"`: `index.ts` is 58.5 KB zipped without React, and 59.7 KB together with `web/index.ts`. SHL-1 gives the whole first load 250 KB.
- What `index.ts` reaches, `pnpm exec vitest run tests/packets/W02/door.test.ts`: nothing that only Node or only a browser has.
- The real other end, `pnpm exec vitest run packages/client/test/real-door.test.ts`: the client and `packages/socket` fit.

## Known limits, without a failing test

The slow switch, the full device, the clock set back, the two tabs, the read with `on` and the store that hangs were each tried once with a throwaway test. The answer that's being written, and the refusal whose part has gone, were only read in the code.

- **A slow switch.** While a word waits for its answer, the first workspace stays on the screen and in `useRead`, and its events go on, for 5 seconds at most. Nothing tells the page that a switch is under way. SGN-4 doesn't say how soon, and an actor normally answers a word at once. To leave the screen first and finish in the background would be better.
- **A refusal whose part has gone.** Words that waited, and whose composer was closed by going to another page of the app, may be refused later: only the promise of `send()` says so, and they're no longer in `useWaiting()`. W01 has to hold that promise above its pages. **[app]**
- **An answer that's being written** when the chat is opened: pieces that came before aren't told again, because a snapshot comes only after a break. Going to another page and back during an answer shows its second half until it's finished. B01 has to keep the pieces above its page, or the client has to. **[app]**
- **The name** and mail address of the person, and the names of their workspaces, stay in the memory of the page after signing out, where React holds the drawing before. No part can reach them, and a reload ends it.
- **A full device.** Without a connection, words that can't be written down wait in the tab alone, and nobody is told that closing it loses them.
- **The device's clock.** When it's a day behind the server's, a word that came too soon after others (`RATE_LIMITED`) waits that day. When it's set back while the app is closed, older words may go after newer ones.
- **Signing out within some milliseconds of a switch,** without a connection and with a slow store: the page shows the app with nobody in it until the line is back. It holds no data.
- **Two tabs in two workspaces** without a connection: a switch in one tab also takes the other's waiting words off the device. They still go as long as that tab stays open.
- **A command with `on`, and an upload,** go over HTTP with the cookie of this moment, and aren't checked against who is signed in, as a new line is. They matter only if the actor didn't end the old person's line.
- **A read with `on`** whose route answers with something that isn't ours, such as a proxy's page, is asked again about three times a second while the line stands. No page of the first app reads a room.
- **A sign-out in the store that hangs** and never answers also holds back the request that ends the session.

## `useWaiting()`

Worth keeping. Without it nobody could see words that a closed tab left, or that they were refused after it was closed: an `error` event names only a code, and comes only while somebody listens. It's also the only way for a page to warn before signing out that words haven't gone yet. `contracts/protocol/client.ts` and the fake client of `packages/testkit` don't have it, so a block can't be tested with it.
