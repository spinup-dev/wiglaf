# client

What the web and the phone share: the line to the actor, what was read, what was pressed, and the four hooks of `contracts/protocol/client.ts`.

```tsx
import { ClientProvider, createClient, useCommand, useConnection, useRead, useWire } from '@app/client';
import { browserNeeds } from '@app/client/web';

const made = await createClient(browserNeeds({ address: location.origin, open: (ref) => router.goTo(ref) }));
if (!made.ok) return showSignIn(made.error.code);   // NOT_SIGNED_IN, PROVIDER_DOWN (no connection, nobody kept), NOT_FOUND (in no workspace)
root.render(<ClientProvider client={made.value} signedOut={<SignIn />}><App /></ClientProvider>);
```

- **The provider** starts everything inside it anew after a switch of workspace, and shows `signedOut` in its place once nobody is signed in, also when the session ended elsewhere. After a new sign-in, call `createClient()` again.
- **`signOut()`** empties the device first. Without a connection it then rejects with `PROVIDER_DOWN`: the session itself still stands, so call it again when there is one.
- **`useWaiting()`** gives what was pressed and isn't there yet, also from before the tab was closed. One with `refused` won't go any more: show it, then `forget(key)`.
- **A switch** first sends what's still going out, for 5 seconds at most. Each thing left is refused, and the page hears an `error` event for what a closed tab had written.
- **The phone** gives its own needs to `createClient()`, with `phoneStore(await openDatabaseAsync('app.db'))` of `@app/client/phone` as the store.

## What goes when

| | With a line | Without one |
| --- | --- | --- |
| Messages, answers, commands that draft or change | At once, in the order of the presses | They wait in a row on the device, and go one by one after `replay_done` |
| A yes, an edit of a card, stop, take control, commands that leave, a key to save | At once | `PROVIDER_DOWN` at once, and never later |
| Keys typed into a computer, pointer moves, a shared document | At once | `PROVIDER_DOWN`. Never kept |

- What lost its answer goes again with its own key. After 2 minutes (a yes, an act that leaves) or 6 days (the rest) nobody can know any more, and it fails with `UNCLEAR_OUTCOME`.
- `send()` rejects with the error itself, `{ code, retryAt?, replacedBy? }`. `run()` and `read()` give it as an answer.
- A question is asked once for all who ask it. `domain/touches.ts` says which event makes which answer old.
- The handshake offers two subprotocols, `actor` and `token.<token>`. The server answers with `actor`, or a browser gives the line up.
- Commands and reads with `on` go over HTTP. There's a line to the person's own agent only.

## Inside

`domain/` holds the rules, `application/` the parts: `actor-line` (one line, its breaks and its numbers), `outbox`, `reads`, `keep` (the device), `routes` (HTTP), `workspace` and `session`.
