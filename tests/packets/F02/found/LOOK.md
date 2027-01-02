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

## After the four repairs

- Replay the four previous failures, `pnpm exec vitest run tests/packets/F02/found/release.test.ts` — all four passed.
- Clear a choice with null across JSON transport, `pnpm exec vitest run tests/packets/F02/found -t 'null choice'` — both sides preserved it.
- Compare required input in JSON Schema and both parsers, `pnpm exec vitest run tests/packets/F02/found -t 'requires input'` — missing failed and explicit null passed.
- Omit optional mentions then send null, `pnpm exec vitest run tests/packets/F02/found -t 'absent mentions'` — only omission passed.
- Nest integer-like keys two lists deep, `pnpm exec vitest run tests/packets/F02/found -t 'integer-like'` — 10 sorted before 2.
- Hash a Hindi tool name, emoji key, decomposed accent and negative zero, `pnpm exec vitest run tests/packets/F02/found -t 'decomposed Unicode'` — matched the hand-written UTF-8 input.
- Exchange a run id for a hand id in a live actor key, `pnpm exec vitest run tests/packets/F02/found -t 'hand id'` — only the run id compiled.
- Call the unfinished access door twice at once, `node --input-type=module -e "import {createAccess} from './packages/access/src/index.ts'; const a=createAccess({}); console.log(await Promise.all([a.require(),a.require()]))"` — both returned “not built: K21”.
- Ban duplicates in send_turn.mentions, `pnpm exec vitest run tests/packets/F02/found -t 'repeated mentions'` — missed the new uniqueItems restriction, so a previously accepted turn could fail.
- Reverse answer_question.answer.anyOf, `pnpm exec vitest run tests/packets/F02/found -t 'reordered answer'` — four false alarms even though the same two answers remain valid.

## Before handing in

- Type-check what the checker wrote, `pnpm exec tsc --noEmit -p tsconfig.json` — the earlier copy of edges.test.ts did not compile (TS18048 on six reads of an index signature). Narrowed the reads with helpers, no assertion changed.
