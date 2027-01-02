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

## Second look

Run from the checkout root with `TMPDIR="$(realpath "$TMPDIR")/"` exported for the compiler test.

- Replay all known faults, `pnpm exec vitest run tests/packets/F02/found/release.test.ts tests/packets/F02/found/edges.test.ts` — all 12 passed.
- Reverse every one of the 98 `anyOf` lists in today's JSON Schema, `node --input-type=module -e "import {jsonSchema,brokenShapes as b} from './packages/protocol/src/index.ts';const d=jsonSchema();const l=[];const w=(v,p)=>{if(Array.isArray(v))return v.forEach((x,i)=>w(x,[...p,i]));if(v&&typeof v==='object'){if(Array.isArray(v.anyOf))l.push(p);for(const [k,x] of Object.entries(v))w(x,[...p,k])}};w(d,[]);let bad=0;for(const p of l){const n=structuredClone(d);const t=p.reduce((a,k)=>a[k],n);t.anyOf=[...t.anyOf].reverse();if(b(d,n).length)bad++}console.log(l.length,bad)"` — `98 0`.
- Reverse every `enum` and `required` list, `node --input-type=module -e "import {jsonSchema,brokenShapes as b} from './packages/protocol/src/index.ts';const d=jsonSchema();const n=structuredClone(d);const w=(v)=>{if(Array.isArray(v))return v.forEach(w);if(v&&typeof v==='object'){if(Array.isArray(v.enum))v.enum=[...v.enum].reverse();if(Array.isArray(v.required))v.required=[...v.required].reverse();Object.values(v).forEach(w)}};w(n);console.log(b(d,n).length)"` — `0`.
- Add `uniqueItems` deep inside `ScreenPart` choices options, and reverse `steer.to` alternatives, `node --input-type=module -e "import {jsonSchema,brokenShapes as b} from './packages/protocol/src/index.ts';const d=jsonSchema();const n=structuredClone(d);n.server.ScreenPart.anyOf.find(v=>v.properties?.part?.const==='choices').properties.items.items.properties.options.uniqueItems=true;console.log(b(d,n));const m=structuredClone(d);m.server.ClientCommand.anyOf.find(v=>v.properties?.type?.const==='steer').properties.to.anyOf.reverse();console.log('steer',b(d,m))"` — named the nested `options` for `uniqueItems`; `steer []`.
- Canonicalize deeply nested integer-like keys, accents and nested negative zero, `node --input-type=module -e "import {canonicalize as c} from './packages/protocol/src/index.ts';console.log(c({z:{b:[{10:1,2:-0}],a:'é'},a:1}))"` — `{"a":1,"z":{"a":"é","b":[{"10":1,"2":0}]}}`.
- Hash a Hindi tool name with an emoji key and negative zero in an array, `node --input-type=module -e "import {createHash} from 'node:crypto';import {argsHash} from './packages/protocol/src/index.ts';const text='[\"नमस्ते\",\"1\",{\"😀\":[0,\"e\\u0301\"]}]';const expected=createHash('sha256').update(text).digest('hex');console.log(argsHash('नमस्ते','1',{'😀':[-0,'e\u0301']})===expected)"` — `true`.
- Compare today's JSON Schema (Ajv 2020) with both Zod sides on a nested future field in an error and a 3-box tuple, `node --input-type=module -e "import Ajv2020 from './node_modules/.pnpm/ajv@8.20.0/node_modules/ajv/dist/2020.js';import {jsonSchema,schemas} from './packages/protocol/src/index.ts';const d=jsonSchema(),a=new Ajv2020({strict:false});for(const s of ['server','client']){const e={type:'command_answer',idempotencyKey:'k',answer:{kind:'failed',error:{code:'INTERNAL',future:1}}};const c={v:1,id:'q',seq:1,at:1,body:{type:'screen_picture',picture:{n:1,at:1,width:1,height:1,data:'x',box:[0,0,1]},app:'Notes'},sig:'s'};for(const [r,v] of [['ServerEvent',e],['CompanionMessage',c]])console.log(s,r,schemas[s][r].safeParse(v).success,a.compile(d[s][r])(v))}"` — both agreed on all four (server refused both, client passed the event and refused the invalid tuple).
- Mix `TakeoverId` for `ApprovalId`, `node --input-type=module -e "import {compile,doorOf} from './tests/packets/F02/built.ts';const s='import type { ApprovalId, TakeoverId } from '+JSON.stringify(doorOf('packages/protocol'))+';\ndeclare const a: ApprovalId, t: TakeoverId;\n';const r=compile({good:s+'export const x: ApprovalId = a; void t;',bad:s+'export const x: ApprovalId = t; void a;'});console.log(r.good.length,r.bad.length)"` — `good 0`, bad `1` (also tried `ChannelId` for `AgentId` and `RecordId` for `BaseId`, both failed to compile).
- Call the three connector doors and the quota door, `node --input-type=module -e "import {createConnector as gh} from './packages/connectors/github/src/index.ts';import {createConnector as gg} from './packages/connectors/google/src/index.ts';import {createConnector as gs} from './packages/connectors/slack/src/index.ts';import {createQuota} from './services/actors/src/quota/index.ts';const made=[gh({}),gg({}),gs({})];console.log(made.map(m=>m.id));for(const m of made){try{m.tools()}catch(e){console.log(m.id,e.message)}}console.log(await createQuota({}).take('x',1))"` — ids `github, google, slack`; each threw its own packet (`K26`, `K24`, `K25`); quota returned `not built: K16`.
- Plant a new `prefixItems` restriction on `send_turn.attachments`, `pnpm exec vitest run tests/packets/F02/found -t 'prefixItems'` — missed: the comparator returned no fault even though the new first-element type rejects older turns. Left `gaps.test.ts`.
- Pass a slide `put` node with no `id` and with a numeric `id`, `pnpm exec vitest run tests/packets/F02/found -t 'slide node'` — the compiler refused both, but the Zod schema of `slides.change` accepted both. Left `gaps.test.ts`.
- Parse a `tab_call` whose args record has an own `__proto__` key, `pnpm exec vitest run tests/packets/F02/found -t '__proto__'` — both sides accepted the message but dropped the key from the parsed args. Left `gaps.test.ts`.
