// What the server stores and sends: one sample or more of each StoredEvent.

import type { StoredEvent } from '../../../contracts/protocol/wire.ts';
import type { HelperRun } from '../../../contracts/protocol/work.ts';
import { AT, chat, HASH, record, type SamplesOf, temporaryChat, ulid, uuid } from './sample.ts';

const line = { seq: 41, at: AT };
const approvalId = ulid<'approval'>(11);
const handId = uuid<'hand'>(13);
const messageId = ulid<'message'>(20);
const questionId = ulid<'question'>(21);
const runId = ulid<'run'>(14);
const screenId = ulid<'live_screen'>(15);
const taskId = ulid<'task'>(17);
const turnId = ulid<'turn'>(18);

const RUN: HelperRun = {
  id: runId,
  helperId: uuid<'helper'>(22),
  taskId,
  state: 'working',
  line: 'Reading portfolio 4 of 9',
  stepsDone: 3,
  stepsTotal: 9,
  viewKind: 'browser',
  spentUsd: 0.042,
  capUsd: 2,
};
const WHOLE_RUN: HelperRun = {
  ...RUN,
  line: {
    say: 'run.reading',
    with: record({ name: 'Nisha', n: 4, when: { at: AT }, price: { amount: 140, currency: 'INR' } }),
  },
  viewRef: 'item://docs/doc/d1',
  handId,
  startedAt: AT,
  endedAt: AT + 1,
};

export const STORED: SamplesOf<StoredEvent> = {
  turn_started: [
    { type: 'turn_started', turnId, channelId: chat, taint: 'private_no_train', ...line },
    { taskId, runId },
  ],
  turn_completed: [{ type: 'turn_completed', turnId, outcome: 'aborted', modelUsed: 'house/large', ...line }, {}],
  message_completed: [{ type: 'message_completed', messageId, ...line }, { channelId: temporaryChat }],
  message_removed: [{ type: 'message_removed', messageId, ...line }, {}],
  reaction_changed: [{ type: 'reaction_changed', messageId, ...line }, {}],
  members_changed: [{ type: 'members_changed', channel: uuid<'agent'>(24), ...line }, {}],
  approval_required: [
    { type: 'approval_required', approvalId, ...line },
    { turnId, taskId },
  ],
  approval_closed: [
    { type: 'approval_closed', approvalId, status: 'approved', ...line },
    { replacedBy: ulid<'approval'>(25) },
  ],
  question_asked: [{ type: 'question_asked', questionId, taskId, ...line }, {}],
  question_answered: [{ type: 'question_answered', questionId, taskId, ...line }, {}],
  task_updated: [{ type: 'task_updated', taskId, status: 'needs_input', ...line }, {}],
  run_updated: [{ type: 'run_updated', run: RUN, ...line }, {}, { type: 'run_updated', run: WHOLE_RUN, ...line }],
  artifact_updated: [
    { type: 'artifact_updated', artifactId: ulid<'artifact'>(12), hash: HASH, kind: 'design_system', ...line },
    {},
  ],
  screen_ready: [{ type: 'screen_ready', screenId, why: 'event_soon', ...line }, {}],
  screen_changed: [{ type: 'screen_changed', screenId, kept: true, ...line }, { route: '/l/unanswered-vendors' }],
  turn_unclear: [{ type: 'turn_unclear', turnId, taskId, tool: 'mail.send', ...line }, {}],
  hand_changed: [
    { type: 'hand_changed', handId, state: 'running', paused: false, ...line },
    {},
    { type: 'hand_changed', handId, state: 'away', paused: true, ...line },
  ],
  takeover_changed: [
    { type: 'takeover_changed', takeoverId: ulid<'takeover'>(16), handId, state: 'active', expiresAt: AT, ...line },
    { by: uuid<'user'>(26) },
  ],
  connection_changed: [
    { type: 'connection_changed', connectionId: uuid<'connection'>(27), status: 'signed_out', ...line },
    {},
  ],
  changed: [{ type: 'changed', event: 'records.changed', ref: 'item://records/row/r1', ...line }, {}],
  error: [
    { type: 'error', code: 'RATE_LIMITED', ...line },
    { turnId, retryAt: AT },
  ],
};
