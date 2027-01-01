// What a person's device sends: one sample or more of each ClientCommand, in every form that wire.ts allows.
import type { HandInput } from '../../../contracts/protocol/compute.ts';
import type { PictureSignal } from '../../../contracts/protocol/computer.ts';
import type { ClientCommand, DocMessage } from '../../../contracts/protocol/wire.ts';
import { anything, chat, HASH, PRESS, type SamplesOf, ulid, uuid } from './sample.ts';

const once = { idempotencyKey: PRESS };
const approvalId = ulid<'approval'>(11);
const artifactId = ulid<'artifact'>(12);
const handId = uuid<'hand'>(13);
const runId = ulid<'run'>(14);
const screenId = ulid<'live_screen'>(15);
const takeoverId = ulid<'takeover'>(16);
const taskId = ulid<'task'>(17);
const turnId = ulid<'turn'>(18);

export const DOC: SamplesOf<DocMessage> = {
  doc_sync: [{ type: 'doc_sync', artifactId, state: 'AQHm8Y0B' }, {}],
  doc_update: [{ type: 'doc_update', artifactId, update: 'AQHm8Y0BAA==' }, {}],
  doc_here: [{ type: 'doc_here', artifactId, who: 'Dev', at: anything({ blockId: 'b3', letter: 12 }) }, {}],
};
const INPUT: readonly HandInput[] = [
  { kind: 'move', x: 0.5, y: 0.25 },
  { kind: 'button', x: 0.5, y: 0.25, button: 'left', down: true },
  { kind: 'scroll', x: 0, y: 1, dx: 0, dy: -120 },
  { kind: 'key', key: 'Enter', down: false },
  { kind: 'text', text: 'नमस्ते' },
];
export const SIGNALS: readonly PictureSignal[] = [
  { kind: 'offer', sdp: 'v=0' },
  { kind: 'answer', sdp: 'v=0' },
  { kind: 'candidate', candidate: 'candidate:1 1 udp 2 192.0.2.1 9 typ host', line: 0 },
  { kind: 'candidate', candidate: '', line: null },
];

export const SENT: SamplesOf<ClientCommand> = {
  resume: [{ type: 'resume', lastSeq: 0 }, {}],
  run_command: [{ type: 'run_command', command: 'tasks.get', input: anything({ taskId }), ...once }, {}],
  send_turn: [
    { type: 'send_turn', text: 'Ask Kiran for 120 badges', ...once },
    {
      channelId: chat,
      attachments: ['item://library/file/01JQ3M8Z5T0000000000000019'],
      replyTo: ulid<'message'>(20),
      mentions: ['Ledger'],
      beside: screenId,
    },
  ],
  steer: [
    { type: 'steer', to: { turnId }, text: 'Only on weekdays', ...once },
    {},
    { type: 'steer', to: { runId }, text: 'Only on weekdays', ...once },
    { type: 'steer', to: { taskId }, text: 'Only on weekdays', ...once },
  ],
  abort_turn: [{ type: 'abort_turn', turnId, ...once }, {}],
  decide_approval: [
    { type: 'decide_approval', approvalId, decision: 'approve', argsHash: HASH, ...once },
    { dontAskAgain: false },
    { type: 'decide_approval', approvalId, decision: 'deny', argsHash: HASH, ...once },
  ],
  revise_approval: [{ type: 'revise_approval', approvalId, args: anything({ subject: 'Badges' }), ...once }, {}],
  answer_question: [
    { type: 'answer_question', questionId: ulid<'question'>(21), answer: { option: 1 }, ...once },
    {},
    { type: 'answer_question', questionId: ulid<'question'>(21), answer: { text: 'Neither' }, ...once },
  ],
  reconcile: [
    { type: 'reconcile', turnId, resolution: 'it_happened', ...once },
    {},
    { type: 'reconcile', turnId, resolution: 'it_did_not', ...once },
  ],
  control_run: [
    { type: 'control_run', of: { runId }, to: 'pause', ...once },
    {},
    { type: 'control_run', of: { taskId }, to: 'continue', ...once },
    { type: 'control_run', of: { taskId }, to: 'stop', ...once },
  ],
  pause_everything: [
    { type: 'pause_everything', what: 'helpers', paused: true, ...once },
    {},
    { type: 'pause_everything', what: 'schedules', paused: false, ...once },
  ],
  open_screen: [
    { type: 'open_screen', why: { kind: 'opened' }, on: 'web', width: 1440, ...once },
    {},
    { type: 'open_screen', why: { kind: 'asked', text: "Who hasn't answered?" }, on: 'desktop', width: 1280, ...once },
    {
      type: 'open_screen',
      why: { kind: 'arriving', event: 'item://schedule/event/e1', minutes: 12 },
      on: 'phone',
      width: 390,
      ...once,
    },
  ],
  change_screen: [{ type: 'change_screen', screenId, sentence: 'Leave out the small ones', ...once }, {}],
  undo_screen: [{ type: 'undo_screen', screenId, ...once }, {}],
  keep_screen: [{ type: 'keep_screen', screenId, kept: true, ...once }, {}],
  pick_choice: [
    { type: 'pick_choice', screenId, partId: 'p1', itemId: 'venue', option: 0, ...once },
    {},
    { type: 'pick_choice', screenId, partId: 'p1', itemId: 'venue', option: null, ...once },
  ],
  tick_item: [{ type: 'tick_item', screenId, partId: 'p2', itemId: 'badges', done: true, ...once }, {}],
  watch_run: [{ type: 'watch_run', runId, on: true }, {}],
  watch_hand: [
    { type: 'watch_hand', handId, way: 'video', width: 1280 },
    {},
    { type: 'watch_hand', handId, way: 'pictures', width: 1280 },
  ],
  unwatch_hand: [{ type: 'unwatch_hand', handId }, {}],
  hand_signal: [
    { type: 'hand_signal', handId, signal: { kind: 'offer', sdp: 'v=0' } },
    {},
    ...SIGNALS.map((signal) => ({ type: 'hand_signal' as const, handId, signal })),
  ],
  take_control: [{ type: 'take_control', handId, ...once }, {}],
  hand_back: [{ type: 'hand_back', takeoverId, ...once }, { note: 'The form is sent' }],
  hand_input: [{ type: 'hand_input', takeoverId, n: 1, input: INPUT }, {}],
  ...DOC,
};
