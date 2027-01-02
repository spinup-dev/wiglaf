# F02 second look

Run from the checkout root. On macOS first run `export TMPDIR="$(realpath "$TMPDIR")/"` so compiler diagnostics use the same paths as the fixtures.

- Round-trip every command, stored event and live event on both sides, `pnpm exec vitest run tests/packets/F02/WIR-3.test.ts` — all samples survived JSON transport.
- Remove required fields and change nested values, `pnpm exec vitest run tests/packets/F02/WIR-3.test.ts -t 'on the server'` — the server refused the damaged messages and unknown fields.
- Insert extra fields inside events, `pnpm exec vitest run tests/packets/F02/WIR-3.test.ts -t 'on the client'` — the client kept the known data.
- Check companion messages, screen parts and command coverage, `pnpm exec vitest run tests/packets/F02/schemas.test.ts` — passed.
- Check the typed factories and unfinished doors, `pnpm exec vitest run tests/packets/F02/SHP-6.test.ts` — each expected stub answered “not built” with its packet.
- Mix three pairs of branded IDs, `pnpm exec vitest run tests/packets/F02/DAT-10.test.ts` — all three failed to compile as expected.
- Reorder nested arguments, swap list elements and sort Unicode keys, `pnpm exec vitest run tests/packets/F02/args-hash.test.ts` — hashes matched the examples and distinguished list order.
- Combine negative zero, accents and reordered keys, `node --input-type=module -e "import {argsHash as h} from './packages/protocol/src/index.ts'; console.log(h('t','1',{b:-0,a:'é'})===h('t','1',{a:'é',b:0}))"` — true.
- Compare releases and add optional then required fields, `pnpm exec vitest run tests/packets/F02/COD-15.test.ts` — only the required addition broke compatibility.
- Change a chart title to a number, `pnpm exec vitest run tests/packets/F02/found -t 'changed title'` — missed because the field name matches a schema annotation.
- Exclude all 64-character hashes, `pnpm exec vitest run tests/packets/F02/found -t 'length restriction'` — the comparison missed a new minimum of 65.
- Replace the answer alternatives with a string, `pnpm exec vitest run tests/packets/F02/found -t 'answer union'` — the comparison missed the lost alternatives.
- Add a future field to a reload event, `pnpm exec vitest run tests/packets/F02/found -t 'future field'` — the client accepted it, but the exported schema forbids extras. Confirmed with Ajv 2020.
