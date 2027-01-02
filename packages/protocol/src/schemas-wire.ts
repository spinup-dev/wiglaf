import type { ZodType } from 'zod';
import { z } from 'zod';
import { artifactKind, errorCode, handFrame, handInput, helperRun, messagePart, openScreenWhy, pictureSignal, privacyTier, screenPart, taskStatus, tileFrame } from './schemas-core.ts';
import { given, id, type Mode, o, ref, u } from './schemas-kit.ts';

const once = (shape: Record<string, z.ZodType>) => ({ idempotencyKey: z.string(), ...shape });
const templateName = () => z.string().regex(/^[^.]+\.[^.]+$/);

export const docMessage = (m: Mode): ZodType =>
  u([
    o(m, { type: z.literal('doc_sync'), artifactId: id<'artifact'>(), state: z.string() }),
    o(m, { type: z.literal('doc_update'), artifactId: id<'artifact'>(), update: z.string() }),
    o(m, { type: z.literal('doc_here'), artifactId: id<'artifact'>(), who: z.string(), at: z.unknown() }),
  ]);

const clientCommandsOne = (m: Mode): ZodType[] => [
  o(m, { type: z.literal('resume'), lastSeq: z.number() }),
  o(m, { type: z.literal('run_command'), command: templateName(), input: z.unknown(), idempotencyKey: z.string() }),
  o(m, once({
    type: z.literal('send_turn'), channelId: id<'channel'>().optional(), text: z.string(),
    attachments: z.array(ref()).optional(), replyTo: id<'message'>().optional(),
    mentions: z.array(z.string()).optional(), beside: id<'live_screen'>().optional(),
  })),
  o(m, once({
    type: z.literal('steer'),
    to: u([
      o(m, { turnId: id<'turn'>() }),
      o(m, { runId: id<'run'>() }),
      o(m, { taskId: id<'task'>() }),
    ]),
    text: z.string(),
  })),
  o(m, once({ type: z.literal('abort_turn'), turnId: id<'turn'>() })),
  o(m, once({
    type: z.literal('decide_approval'), approvalId: id<'approval'>(), decision: z.enum(['approve', 'deny']),
    argsHash: z.string(), dontAskAgain: z.boolean().optional(),
  })),
  o(m, once({ type: z.literal('revise_approval'), approvalId: id<'approval'>(), args: z.unknown() })),
  o(m, once({
    type: z.literal('answer_question'), questionId: id<'question'>(),
    answer: u([o(m, { option: z.number() }), o(m, { text: z.string() })]),
  })),
  o(m, once({
    type: z.literal('reconcile'), turnId: id<'turn'>(), resolution: z.enum(['it_happened', 'it_did_not']),
  })),
  o(m, once({
    type: z.literal('control_run'),
    of: u([o(m, { runId: id<'run'>() }), o(m, { taskId: id<'task'>() })]),
    to: z.enum(['pause', 'continue', 'stop']),
  })),
  o(m, once({
    type: z.literal('pause_everything'), what: z.enum(['helpers', 'schedules']), paused: z.boolean(),
  })),
];

const clientCommandsTwo = (m: Mode): ZodType[] => [
  o(m, once({
    type: z.literal('open_screen'), why: openScreenWhy(m), on: z.enum(['web', 'phone', 'desktop']), width: z.number(),
  })),
  o(m, once({ type: z.literal('change_screen'), screenId: id<'live_screen'>(), sentence: z.string() })),
  o(m, once({ type: z.literal('undo_screen'), screenId: id<'live_screen'>() })),
  o(m, once({ type: z.literal('keep_screen'), screenId: id<'live_screen'>(), kept: z.boolean() })),
  o(m, once({
    type: z.literal('pick_choice'), screenId: id<'live_screen'>(), partId: z.string(), itemId: z.string(),
    option: z.number().nullable(),
  })),
  o(m, once({
    type: z.literal('tick_item'), screenId: id<'live_screen'>(), partId: z.string(), itemId: z.string(),
    done: z.boolean(),
  })),
  o(m, { type: z.literal('watch_run'), runId: id<'run'>(), on: z.boolean() }),
  o(m, { type: z.literal('watch_hand'), handId: id<'hand'>(), way: z.enum(['video', 'pictures']), width: z.number() }),
  o(m, { type: z.literal('unwatch_hand'), handId: id<'hand'>() }),
  o(m, { type: z.literal('hand_signal'), handId: id<'hand'>(), signal: pictureSignal(m) }),
  o(m, once({ type: z.literal('take_control'), handId: id<'hand'>() })),
  o(m, once({ type: z.literal('hand_back'), takeoverId: id<'takeover'>(), note: z.string().optional() })),
  o(m, {
    type: z.literal('hand_input'), takeoverId: id<'takeover'>(), n: z.number(), input: z.array(handInput(m)),
  }),
];

export const clientCommand = (m: Mode): ZodType =>
  u([...clientCommandsOne(m), ...clientCommandsTwo(m), docMessage(m)]);

const publicError = (m: Mode): ZodType =>
  o(m, {
    code: errorCode(), retryAt: z.number().optional(),
    current: o(m, { hash: z.string(), url: z.string().optional() }).optional(),
    approvalId: id<'approval'>().optional(), replacedBy: id<'approval'>().optional(),
    cap: z.enum(['task', 'person', 'month', 'house']).optional(),
  });

export const commandAnswer = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('done'), output: given() }),
    o(m, { kind: z.literal('waiting'), approvalId: id<'approval'>() }),
    o(m, { kind: z.literal('failed'), error: publicError(m) }),
  ]);

const storedEvents = (m: Mode): ZodType[] => {
  const line = { seq: z.number(), at: z.number() };
  return [
    o(m, { type: z.literal('turn_started'), turnId: id<'turn'>(), channelId: id<'channel'>(), taint: privacyTier(), ...line,
      taskId: id<'task'>().optional(), runId: id<'run'>().optional() }),
    o(m, { type: z.literal('turn_completed'), turnId: id<'turn'>(), outcome: z.enum(['done', 'failed', 'aborted', 'unclear']),
      modelUsed: z.string(), ...line }),
    o(m, { type: z.literal('message_completed'), messageId: id<'message'>(), channelId: id<'channel'>().optional(), ...line }),
    o(m, { type: z.literal('message_removed'), messageId: id<'message'>(), ...line }),
    o(m, { type: z.literal('reaction_changed'), messageId: id<'message'>(), ...line }),
    o(m, { type: z.literal('members_changed'), channel: id<'agent'>(), ...line }),
    o(m, { type: z.literal('approval_required'), approvalId: id<'approval'>(), turnId: id<'turn'>().optional(),
      taskId: id<'task'>().optional(), ...line }),
    o(m, { type: z.literal('approval_closed'), approvalId: id<'approval'>(), status: z.enum(['approved', 'denied', 'expired', 'invalidated']),
      replacedBy: id<'approval'>().optional(), ...line }),
    o(m, { type: z.literal('question_asked'), questionId: id<'question'>(), taskId: id<'task'>(), ...line }),
    o(m, { type: z.literal('question_answered'), questionId: id<'question'>(), taskId: id<'task'>(), ...line }),
    o(m, { type: z.literal('task_updated'), taskId: id<'task'>(), status: taskStatus(), ...line }),
    o(m, { type: z.literal('run_updated'), run: helperRun(m), ...line }),
    o(m, { type: z.literal('artifact_updated'), artifactId: id<'artifact'>(), hash: z.string(), kind: artifactKind(), ...line }),
    o(m, { type: z.literal('screen_ready'), screenId: id<'live_screen'>(), why: z.enum(['opened', 'asked', 'changed', 'event_soon', 'arriving', 'something_broke', 'ready', 'day_over']), ...line }),
    o(m, { type: z.literal('screen_changed'), screenId: id<'live_screen'>(), kept: z.boolean(), route: z.string().optional(), ...line }),
    o(m, { type: z.literal('turn_unclear'), turnId: id<'turn'>(), taskId: id<'task'>(), tool: z.string(), ...line }),
    o(m, { type: z.literal('hand_changed'), handId: id<'hand'>(), state: u([z.enum(['starting', 'running', 'stopped', 'destroyed']), z.literal('away')]), paused: z.boolean(), ...line }),
    o(m, { type: z.literal('takeover_changed'), takeoverId: id<'takeover'>(), handId: id<'hand'>(), state: z.enum(['asked', 'active', 'released', 'expired']),
      by: id<'user'>().optional(), expiresAt: z.number(), ...line }),
    o(m, { type: z.literal('connection_changed'), connectionId: id<'connection'>(), status: z.enum(['active', 'signed_out', 'off']), ...line }),
    o(m, { type: z.literal('changed'), event: templateName(), ref: ref(), ...line }),
    o(m, { type: z.literal('error'), code: errorCode(), turnId: id<'turn'>().optional(), retryAt: z.number().optional(), ...line }),
  ];
};

const liveEvents = (m: Mode): ZodType[] => [
  o(m, { type: z.literal('hello'), protocol: z.number(), seq: z.number() }),
  o(m, { type: z.literal('replay_done'), seq: z.number() }),
  o(m, { type: z.literal('reload_needed') }),
  o(m, { type: z.literal('command_answer'), idempotencyKey: z.string(), answer: commandAnswer(m) }),
  o(m, { type: z.literal('token_delta'), turnId: id<'turn'>(), messageId: id<'message'>(), delta: z.string(), reasoning: z.boolean().optional() }),
  o(m, { type: z.literal('text_restart'), messageId: id<'message'>(), keep: z.number() }),
  o(m, { type: z.literal('message_snapshot'), messageId: id<'message'>(), body: z.array(messagePart(m)),
    state: z.enum(['streaming', 'complete']) }),
  o(m, { type: z.literal('tool_status'), turnId: id<'turn'>(), tool: z.string(),
    status: z.enum(['queued', 'running', 'done', 'denied']), line: z.string().optional() }),
  o(m, { type: z.literal('screen_part'), screenId: id<'live_screen'>(), n: z.number(),
    part: o(m, { id: z.string(), size: z.enum(['main', 'side']), body: screenPart(m) }) }),
  o(m, { type: z.literal('tile_frame'), runId: id<'run'>(), n: z.number(), frame: tileFrame(m) }),
  o(m, { type: z.literal('hand_frame'), handId: id<'hand'>(), frame: handFrame(m) }),
  o(m, { type: z.literal('hand_signal'), handId: id<'hand'>(), signal: pictureSignal(m) }),
  o(m, { type: z.literal('hand_terminal'), handId: id<'hand'>(), tab: z.string(), at: z.number(), text: z.string() }),
  docMessage(m),
];

export const serverEvent = (m: Mode): ZodType => u([...storedEvents(m), ...liveEvents(m)]);
