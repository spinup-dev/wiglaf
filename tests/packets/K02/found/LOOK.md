# K02, a second look

What was tried on the live connection. Each fault has a failing test in `faults.test.ts`, with its rule over it. What held is in `real.test.ts`, `holds.test.ts` and `rough.test.ts`. Commands run from the repo root. `F=tests/packets/K02/found` stands for the folder.

`server.ts` is a real WebSocket server on localhost, `road.ts` a network that a test can break or hold still, and the device is Node's own `WebSocket`. `ws` isn't a package of ours, so nothing here imports it. happy-dom brings it along, and with `WS="$PWD/$(ls -d node_modules/.pnpm/ws@8*/node_modules/ws)"` before a command, the same tests run on it. Both gave the same results.

## Faults

- **Serious.** A document of 100 KB, asked for right after the resume: `pnpm exec vitest run $F/faults.test.ts -t "a document of 100 KB"`. The line closes with 1013 at each of 5 tries. The answer comes while the door reads the events, and only 64 KB may be kept then.
- **Serious.** A second person opens the same document while a phone still reads it: `pnpm exec vitest run $F/faults.test.ts -t "someone else who opens"`. The second answer goes to the phone too, and ends its line in the middle of its own document.
- **Serious.** A page that asks for a long log and two small things: `pnpm exec vitest run $F/faults.test.ts -t "a long log"`. The next answer finds over 1 MB waiting and the line is closed, with all three lost. Asked again with the same keys, the same happens, for ever, also on localhost.
- **Serious, and a gap in the contract.** The picture while one person has control: `pnpm exec vitest run $F/faults.test.ts -t "the picture goes only"`. `computer.ts` says that only they get it. `tell()` reaches everyone, and an actor has no other way to speak. See "For one device" below.
- **Small.** A phone that sleeps when its token ends: `pnpm exec vitest run $F/faults.test.ts -t "a phone that sleeps"`. The door says `close()` and looks no more, so the socket stays up to 30 seconds. WIR-2 gives it 2. Nothing is said on it any more.

All but the fourth were seen to pass with larger limits and a `terminate()` 1.5 seconds after `close()`, put in for a moment and taken out again. So the tests can be met. Larger limits alone aren't the answer: WIR-6 wants a bound.

## What held

On a real line:

- 30 cuts after a random byte, most of them inside a frame: `pnpm exec vitest run $F/real.test.ts -t "30 cuts"`. The text and the events are exact.
- A device that stops reading, beside one that reads, with 4 MB written: `pnpm exec vitest run $F/real.test.ts -t "stops reading"`. `bufferedAmount` is true once the kernels are full. At most 66,180 bytes waited in Node, and the other device's latest piece came after 3 to 10 ms.
- 200 lines at once: `pnpm exec vitest run $F/real.test.ts -t "200 lines"`. 304 pieces were with everyone after 0.3 to 0.6 seconds.
- An answer of 5 MB in Hindi, alone, with a text written beside it: `pnpm exec vitest run $F/real.test.ts -t "5 MB"`.
- `close()` against `terminate()`: `pnpm exec vitest run $F/real.test.ts -t "unread"`. With nothing waiting the device hears 4401, and with unread bytes 1006.
- `drop()` while the device doesn't read: `pnpm exec vitest run $F/real.test.ts -t "after drop"`. No word told after it arrives. About 760 KB from before it did, since the kernels held them.

On a line in the test's hand:

- `drop()` and the token's end, each while access is asked, the last seq is read, missed rows are read, and a slow device is waited for: `pnpm exec vitest run $F/holds.test.ts -t "a line that ends"`. Nothing more comes, and the other person in the channel has everything.
- Access that throws, and that says no after a long while: `pnpm exec vitest run $F/holds.test.ts -t "access"`. Nothing was said, and nothing asked meanwhile was done.
- Another person, her agent, and someone who stands in for her, each with her token: `pnpm exec vitest run $F/holds.test.ts -t "a caller who is"`. All get 4401.
- A resume from -1, 2.5, 1e308, a text, null and half a message: `pnpm exec vitest run $F/holds.test.ts -t "after a resume"`.
- Rows saved and not yet told, told twice, with holes, and the last one deleted: `pnpm exec vitest run $F/holds.test.ts -t "told twice"`.
- Two resumes from two places during one read: `pnpm exec vitest run $F/holds.test.ts -t "two resumes"`.
- 10,000 commands at once, and ten things that are no message: `pnpm exec vitest run $F/holds.test.ts -t "misbehaves"`.
- An event of 5 MB to a slow device and a fast one: `pnpm exec vitest run $F/rough.test.ts -t "event of 5 MB"`.
- 1,000 devices that never read: `pnpm exec vitest run $F/rough.test.ts -t "never read"`. 63 MB in all, 65,940 bytes for one, and not more with more text.
- 60 random evenings of two people, each 400 steps of writing, another model, deleted rows, cuts, slow lines and coming back: `pnpm exec vitest run $F/rough.test.ts -t "random evenings"`.

## For one device, and what everyone gets

What an actor means for one device goes to every line of that actor:

- `hand_frame` during control: everyone who has that computer's page open sees what the person in control sees, such as their mail or a sign-in. Before control it's the same picture for all, as meant.
- `hand_signal`: every other device on that computer, the person's own and a colleague's, gets the gateway's answer: its session's name, passphrase, fingerprint and network addresses. It can't show them the video, since that is tied to the first device's own key. But a second device that is connecting takes the wrong answer, and its video fails.
- `doc_sync`: only people who may open that document, so nobody learns anything. Everyone pays for the whole document each time someone opens it, and lines close, as above.
- `command_answer` is safe: `tell()` drops it.

It needs a decision before S04, S09 and A01: `LiveActor.send` must know the line that asked, or `tell()` must take whom it's for. `showsOnlyTo` in `faults.test.ts` is the one line to change then.

## The builder's numbers against the rules

- 64 KB waiting, at most 1,000 devices at 64 MB: fits WIR-6. For what's kept and can't be told again it's too little: see the first two faults.
- 250 ms between two looks: longer than the 200 ms of WIR-6. A healthy device on 10 Mbit that gets an answer of 100 KB has its text 250 ms late, once, and as a snapshot. WIR-6 speaks of a slow client holding back others, so this is no fault.
- Pictures of 120 KB, 10 a second: all come at 10 Mbit, and 40 of 100 at 5 Mbit. "A slow line gets fewer pictures" holds.
- The codes 4401, 4403, 4404, 1011 and 1013 may all be sent by a server, and W02's tests read 4401 the same way. A device with unread bytes hears 1006 in place of 4401 or 4403, and learns the reason when it comes back.

## Known limits, without a failing test

Seen in throwaway tests, apart from the last three, which were read in the code. No rule settles them, or only a broken contract leads there.

- A row that is saved and never told is lost for good once the next one is told: a device hears 1 and 3, and comes back with 3. An engine that dies between the two and wakes in the same program does that. The hole in the seq is there to be seen.
- A row told before it's saved is lost for a device that catches up in that moment. Of two rows told in the wrong order the lower one is lost.
- `actor(key)` is asked once for each line. When an agent is woken again with a new engine in the same program, old lines go on speaking to the old one. `compose/` must give something that finds the newest, or call `destroy`. The README doesn't say so.
- Between the loss of access and `drop()`, an open line goes on: the door asks `access.require` only when it opens. So the actor must ask for each command (ACC-1).
- One socket given to two actors: both answer, and one `send_turn` is done by both. Whoever accepts the socket must not do that.
- An output with a BigInt, or one that JSON can't write, is an unhandled rejection, which ends a Node program and all its lines. Every other error of an actor is caught.
- More than 100 messages before a line is open close it, and a device that sends them all again is closed again. W02's client waits for `replay_done`, so it doesn't meet this.
- Rows that come faster than they can be read: nothing goes out until they stop, apart from one `reload_needed` for each 500.
- `#held` counts messages and not bytes, so whoever accepts the socket must limit a message's size.
- A caller whose role differs from the token's is let in with the caller's role, and a change of role reaches no open line.
- `send`, `run` and `request` of the door reject when an actor throws, in place of a `Result`. And `request` can't check the customer, since `ActRequest` names no workspace.
