# testkit

A fake of every port and door in `contracts/protocol`, a suite for each that the real one runs too, and a client for the tests of screens.

```ts
import { fakeClient, fakeClock, fakeDoors, portSuites } from '@app/testkit';

const clock = fakeClock(at);                        // stands still until advance() or set()
const doors = fakeDoors({ clock, plan: 'pro' });    // also `me`, `owners`, `membersMayAddTools`. Left out: NOW, the free plan, an owner
await portSuites.Files(() => doors.files);          // throws with the reason when a port breaks its promise
const client = fakeClient(makeLanternWorld());      // the four hooks, and emit, setLine, setWorld, answer, sent, opened
```

- `fake<Port>()` needs nothing, and takes `{ clock }` where time matters. Without one it's always January 5, 2027, 9:10 AM in Kolkata.
- Every row is copied going in and out, and a page has 100 rows at most. Everything opens in a browser. `world/index.ts` has Lantern Events.
- `test/same-*.test.tsx` runs the same cases on `fakeClient` and on `packages/client`. Three things differ: the fake answers in the same draw, so
  ask for `loading` with `answer(command, 'never')`. It has no provider, so a page isn't made anew after `switchTo()` or taken away by `signOut()`.
  And it has no `useWaiting()`.

| Fake | Refuses |
| --- | --- |
| Access, Sessions | What `RIGHTS` says no to, another workspace's actor or a ref that `owners` gives to one, who was shut out, an ended session |
| CommandBus, ActorDoor | Unknown commands, wrong input, a missing right, a key used for something else. An act that leaves gives `waiting`, and runs once under its card's id after a yes. ActorDoor: another workspace, an agent's yes |
| WorkStore | A yes that's late, second, for another act or for no card. Commands about a task, run or screen it hasn't got. Fill it with `rows` |
| Budget, Plans | More than `plans.json` gives: task, day, month, messages, hours, storage, apps. A hold settled twice, or extended after 15 minutes. See `ledger` |
| Vault | A state used twice, made up, for another app or 10 minutes old. Signing in again as someone else |
| Payments, ChannelAdapter | What isn't signed, was changed or is 5 minutes old: `fakePaymentRequest`, `fakeChannelRequest` sign. Cards too long or with money in them |
| Sites, Plugins, WorkflowEngine | A yes for a second act, a web name that's taken, waking a run that was stopped |
| Files, FileStore, SearchIndex | An old `baseHash`, over 30 MB. Another workspace's key, also for a link, which is thrown. Guests find nothing |
| NetGuard, BrowserDriver | Addresses inside our own network. Browser: an old lease, going back from the first page |
| SandboxDriver, Hands | An old lease, a machine that's stopped or gone, a path out of the folder. Hands: another workspace |
| Control, Pictures | A second person, keys or a handing back from who isn't in control, or after 30 minutes. Others see `covered` |
| Runs | Waking or telling a run that was stopped |
| PolicyGate, ScreenChecker | It asks before what leaves, also when called `read`. A screen with something missing, parts that aren't in the catalog |
| Redactor | Nothing, but it takes out common keys, card numbers and government numbers. Not base64, health or family |

**Believed without a check:** who owns a ref or an indexed item, that `capUsd`, `maxUsd` and a person's own cap hold, and what a page or a shell command does (`echo`, `exit` and `sleep` are known). Connector, Exporter, Memory, Model*, Notifier, Mailer, Portability, PromptBuilder, Quota, Retention, Scanner, ScreenMaker, SpeechWriter, Swarm, Tool*, Watches refuse only what isn't there or is empty.
