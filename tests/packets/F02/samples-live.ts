// What the server sends and doesn't store: one sample or more of each LiveEvent, with every part of a live screen.
import type { PartName, ScreenPart } from '../../../contracts/protocol/screen.ts';
import type { LiveEvent } from '../../../contracts/protocol/wire.ts';
import type { MessagePart, TileFrame } from '../../../contracts/protocol/work.ts';
import { AT, anything, HASH, PRESS, record, type SamplesOf, ulid, uuid } from './sample.ts';
import { DOC, SIGNALS } from './samples-sent.ts';

const handId = uuid<'hand'>(13);
const messageId = ulid<'message'>(20);
const runId = ulid<'run'>(14);
const screenId = ulid<'live_screen'>(15);
const turnId = ulid<'turn'>(18);
const ref = 'item://tasks/task/t1';
const from = { query: 'vendors', path: '/rows/0/name' };
const say = { label: 'Nudge them', action: { kind: 'say' as const, text: 'Nudge the three' } };
const args = record({ taskId: anything({ any: 1 }) });

/** Each part whole, and those with more than one form in each of them. */
export const PARTS: { [P in PartName]: Extract<ScreenPart, { part: P }>[] } = {
  choices: [
    {
      part: 'choices',
      title: 'Pick a place',
      items: [
        {
          id: 'a',
          ask: 'Where?',
          hint: from,
          options: [{ label: 'Hall', detail: 'Near', picture: ref, picked: true }],
        },
        { id: 'b', ask: 'When?', hint: 'In March', options: [{ label: 'Friday', detail: from }, { label: 'Monday' }] },
      ],
    },
  ],
  who: [
    { part: 'who', ref },
    { part: 'who', ref, lastWord: from, facts: [ref], button: { label: 'Call', action: { kind: 'call', ref } } },
  ],
  table: [
    { part: 'table', rows: from, columns: [{ label: 'Who', path: '/name' }] },
    {
      part: 'table',
      title: 'Not answered',
      rows: from,
      columns: [{ label: 'Price', path: '/price', as: 'money' }],
      rowButton: { label: 'Nudge', action: { kind: 'say', text: ['Nudge ', { fromRow: '/name' }] } },
    },
    {
      part: 'table',
      rows: from,
      columns: [],
      rowButton: { label: 'Open', action: { kind: 'open', ref: { fromRow: '/ref' } } },
    },
    {
      part: 'table',
      rows: from,
      columns: [],
      rowButton: { label: 'Start', action: { kind: 'command', command: 'tasks.start', args } },
    },
  ],
  chart: [{ part: 'chart', title: 'Spent', rows: from, x: '/day', y: '/usd', as: 'bars', note: 'Until today' }],
  number: [{ part: 'number', label: 'Left', value: from, compare: from }],
  check_list: [
    { part: 'check_list', title: 'Before you go', items: [{ id: 'c', text: 'Badges', detail: '120', from: ref }] },
  ],
  list: [{ part: 'list', title: 'Also yours', items: [{ ref }, { ref, line: 'Due today', button: say }] }],
  done_list: [{ part: 'done_list', refs: [ref] }],
  before_after: [{ part: 'before_after', before: ref, after: ref, change: ref }],
  way: [{ part: 'way', to: ref, buttons: [{ label: 'Open', action: { kind: 'open', ref } }] }],
  next: [{ part: 'next', label: 'Then', ref, text: 'At 3' }],
  file: [{ part: 'file', ref }],
  item: [{ part: 'item', ref, button: { label: 'Start', action: { kind: 'command', command: 'tasks.start', args } } }],
  note: [{ part: 'note', trade: 'numbers', text: 'Two orders have no date', from: ref, button: say }],
  yes: [{ part: 'yes', approvalId: ulid<'approval'>(11) }],
  working: [{ part: 'working' }],
};
const MESSAGE: readonly MessagePart[] = [
  { kind: 'text', text: 'Three said **yes**' },
  { kind: 'did', line: 'Read 2 emails', seconds: 4 },
  { kind: 'item', ref },
  { kind: 'approval', approvalId: ulid<'approval'>(11) },
  { kind: 'receipt', line: { say: 'receipt.sent' }, at: AT },
];
const FRAMES: readonly TileFrame[] = [
  { kind: 'steps', steps: [{ title: 'Ask', found: '3 quotes', state: 'now' }] },
  { kind: 'browser', imageUrl: '/f/1', width: 640, height: 400, pointer: { x: 3, y: 4 }, address: 'hotel.example' },
  { kind: 'code', file: 'a.ts', hunk: '+1', checks: { passed: 3, total: 4 } },
  { kind: 'sheet', sheet: 'Budget', cells: [{ a1: 'B2', value: '140' }], selection: 'B2' },
  { kind: 'doc', title: 'Venue', tail: 'The hall holds' },
  { kind: 'chart', points: [1, 2.5], label: 'Spent', value: '$12' },
];
const PICTURE = { n: 1, at: AT, width: 1280, height: 800, data: 'UklGRg==' };
const part = (body: ScreenPart) => ({ id: 'p1', size: 'side' as const, body });

export const LIVE: SamplesOf<LiveEvent> = {
  hello: [{ type: 'hello', protocol: 1, seq: 0 }, {}],
  replay_done: [{ type: 'replay_done', seq: 41 }, {}],
  reload_needed: [{ type: 'reload_needed' }, {}],
  command_answer: [
    { type: 'command_answer', idempotencyKey: PRESS, answer: { kind: 'done', output: anything({ rows: [] }) } },
    {},
    {
      type: 'command_answer',
      idempotencyKey: PRESS,
      answer: { kind: 'waiting', approvalId: ulid<'approval'>(11) },
    },
    { type: 'command_answer', idempotencyKey: PRESS, answer: { kind: 'failed', error: { code: 'NOT_FOUND' } } },
    {
      type: 'command_answer',
      idempotencyKey: PRESS,
      answer: {
        kind: 'failed',
        error: {
          code: 'CONFLICT',
          retryAt: AT,
          current: { hash: HASH, url: '/f/1' },
          approvalId: ulid<'approval'>(11),
          replacedBy: ulid<'approval'>(25),
          cap: 'person',
        },
      },
    },
  ],
  token_delta: [{ type: 'token_delta', turnId, messageId, delta: ' three' }, { reasoning: true }],
  text_restart: [{ type: 'text_restart', messageId, keep: 120 }, {}],
  message_snapshot: [{ type: 'message_snapshot', messageId, body: MESSAGE, state: 'streaming' }, {}],
  tool_status: [{ type: 'tool_status', turnId, tool: 'web.read', status: 'running' }, { line: 'Reading' }],
  screen_part: [
    { type: 'screen_part', screenId, n: 0, part: part({ part: 'working' }) },
    {},
    ...Object.values(PARTS)
      .flat()
      .map((body, n) => ({ type: 'screen_part' as const, screenId, n, part: part(body) })),
  ],
  tile_frame: [
    { type: 'tile_frame', runId, n: 0, frame: { kind: 'steps', steps: [] } },
    {},
    ...FRAMES.map((frame, n) => ({ type: 'tile_frame' as const, runId, n, frame })),
  ],
  hand_frame: [
    { type: 'hand_frame', handId, frame: { kind: 'picture', picture: PICTURE } },
    {},
    {
      type: 'hand_frame',
      handId,
      frame: { kind: 'picture', picture: { ...PICTURE, box: [0, 0, 64, 64], pointer: { x: 3, y: 4 } } },
    },
    { type: 'hand_frame', handId, frame: { kind: 'covered', by: uuid<'user'>(26), at: AT } },
    { type: 'hand_frame', handId, frame: { kind: 'stopped', at: AT } },
  ],
  hand_signal: [
    { type: 'hand_signal', handId, signal: { kind: 'answer', sdp: 'v=0' } },
    {},
    ...SIGNALS.map((signal) => ({ type: 'hand_signal' as const, handId, signal })),
  ],
  hand_terminal: [{ type: 'hand_terminal', handId, tab: 'Checks', at: 4096, text: 'ok\n' }, {}],
  ...DOC,
};
