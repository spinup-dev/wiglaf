# The shared shapes

Copy this folder to `packages/protocol/src/` unchanged (packet F02). It has types, a few tables of plain data (`ERROR_STATUS`, `RIGHTS`, `COMMANDS`, `LIVE`) and `defineCommand()`: no React, no database, no network. Every file here may only grow (COD-15). Formatting and file size aren't checked for these copies.

| File | What's in it |
| --- | --- |
| `ids.ts`, `errors.ts` | Ids that can't be mixed up, addresses, actor keys. Every error with its HTTP status |
| `policy.ts` | Risks, the table of rights, the gate, the card that asks for a yes, requests from a channel |
| `work.ts`, `screen.ts` | Chats, tasks, helpers, schedules, files, memory. Live screens, their parts, and what a card says |
| `compute.ts`, `computer.ts` | The drivers of computers and browsers. Watching one, its time line, taking control, terminal, files |
| `workflow.ts` | Steps that run again and again |
| `commands.ts` | Every command: id, risk, who may use it, input, output. The lists are in `commands-*.ts`, one line for each. `COMMAND_OWNER` and `ANSWERED_BY` (in `wire.ts`) name the packet that answers |
| `wire.ts` | The live connection, and writing together |
| `models.ts`, `ports.ts` | Models, and the rest of the outside world. One small interface each |
| `services.ts` | The doors between our own packages, each with its packet and its `create...()` function. `Doors` is what `compose/` puts together |
| `block.ts`, `client.ts` | What a block is, and what its screens use: `useRead`, `useCommand`, `useWire`, `useConnection` |
| `drawn.ts` | How a package shows its parts, movements and screens to the picture check |
| `companion.ts` | The line to a person's own computer, and to the Chrome extension |
| `args-hash.example.json` | The argument hash, worked out |

No file imports one that stands further down in `index.ts`, so there are no circles.

**F02 adds beside them:** the Zod schemas for `ClientCommand`, `ServerEvent`, the companion's messages, the parts of a live screen, and the input and output of every command; a test that each schema and its type agree; `canonicalize` and `argsHash`; the JSON Schema and the Rust types; and the first `index.ts` of each package in `services.ts`, which answers "not built" with the packet's id. A schema refuses unknown fields on the server and passes over them on the client.

## The argument hash

`argsHash(tool, toolVersion, args) = sha256(utf8(canonicalize([tool, toolVersion, args])))`, as 64 small hex letters.

- `canonicalize` is RFC 8785: no spaces, keys sorted by their UTF-16 letters, numbers and strings written as `JSON.stringify` does. The list holds the three things in this order.
- It's the only formula for an approval. The Rust copy in `crates/core` gives the same. Every other `Sha256` here has the same form.
- The connection's id, a file's hash and a version's number are part of `args`. So a yes never covers another account, a changed file or a newer version.

For `mail.send`, version `1`, and the badge email to Northgate Print, the text begins `["mail.send","1",{"bcc":[],"body":"Hi Kiran, can you print 120 badges` and the hash is

`dd30d1b1eed69a6733fa8c3bfa6bff822b00be005d8c0da363800a43bbe324ad`

With 121 badges it's `dcb06106a5ae23f3142a25db7fe12e9a8e4cc78c8833bb436017104c90f7487c`. The whole text, and two more cases, are in `args-hash.example.json`.
