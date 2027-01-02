# testkit

Fakes for every port and door in `contracts/protocol`, plus contract suites that the
real implementations can run too.

```ts
import { fakeDoors, fakeClock, portSuites } from '@app/testkit';

const doors = fakeDoors();          // fresh, independent Doors bag
const clock = fakeClock(0);         // stands still until advance() or set()
await portSuites.Files(() => doors.files);
```

Every port has a factory named `fake<Port>()`, callable with no arguments, and a
matching entry in `portSuites`. The suites check the port contract and reject broken
implementations. `fakeClock(start?)` and `fakeIdSource()` are deterministic; no fake
touches the network, the clock, or another fake's state.

Commands:

```
pnpm gate F04-build
```
