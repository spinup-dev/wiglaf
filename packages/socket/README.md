# socket

The live connection between a device and an actor: what was missed, a snapshot of a text that's being written, then everything as it happens.

```ts
import { createActorDoor } from '@app/socket';

const door = createActorDoor({ clock, timer, access, actor, report });
door.open(to, caller, token, socket);   // the token's signature was checked before. Everything else is checked here
door.tell(to, event);                   // an actor tells everyone who has it open. Returns at once
await door.drop(userId, why);           // every line of that person in this program
```

`send`, `run`, `request`, `receipt` and `destroy` are those of `ActorDoor` in `services.ts`. They go to `actor(key)`.

## What it needs

- **`actor(key)`**: `events` is `ui_events`. `last()` is the highest seq there ever was, so it comes from `sqlite_sequence` and not from `MAX(seq)`.
  `request`, `receipt` and `destroy` may be missing: then the door answers INTERNAL.
- **Order**: a stored event is told after its row is saved, in the order of `seq`. A piece of text is told after it's in `writing()`.
- **`socket.bufferedAmount`** has to be true. It's all the door knows about a slow device. With `terminate()`, what still waits is taken back when a line ends.
- **`timer`** runs on the same time as `clock`.
- **`report`** hears of what threw, with the name of the error only. Its words may be a person's.

## How a slow device is treated

| Waiting for it | Then |
| --- | --- |
| 64 KB | It gets no more pieces, and nothing is kept for it. When 8 KB are left, it gets the rows it missed and a snapshot |
| More than 500 events missed | `reload_needed`, and on from there |
| 64 KB of documents' changes, which nobody can give again | Its line is closed with 1013, and it starts afresh |
| 1 MB of answers | The same. A key gets its answer again |

## When a line is closed

4401 the token ended or is for something else. 4000 and the HTTP status of the error when access is missing or was taken away. 1013 come back now. 1011 something broke here. The reason is a code, never more.
