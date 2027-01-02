import { expect, it } from 'vitest';
import type { AppError, ApprovalId, MessageId, ServerEvent, StoredEvent } from '../../../protocol/src/index.ts';
import {
  answerOf,
  failedOf,
  isForOneLine,
  isOnlyOnce,
  isStored,
  readMessage,
  stillWritten,
  withoutDetail,
} from './messages.ts';

const CARD = 'approval-1' as ApprovalId;
const FULL: AppError = {
  code: 'CONFLICT',
  detail: 'row 7',
  retryAt: 5,
  current: { hash: 'ab' },
  approvalId: CARD,
  replacedBy: 'approval-2' as ApprovalId,
  cap: 'month',
};
const { detail: _, ...PUBLIC } = FULL;
const ofType = (type: ServerEvent['type'], more: object = {}) => ({ type, ...more }) as ServerEvent;

it('reads a message of wire.ts', () => {
  const command = { type: 'resume', lastSeq: 4 };
  expect(readMessage(JSON.stringify(command))).toEqual({ kind: 'command', command });
});

it.each<[string, unknown, object]>([
  [
    'with its key, so that it can be answered',
    '{"type":"later","idempotencyKey":"key-1"}',
    { idempotencyKey: 'key-1' },
  ],
  ['whose key is no text', '{"type":"later","idempotencyKey":7}', {}],
  ['without a key', '{"type":"later"}', {}],
  ['that is null', 'null', {}],
  ['that is a text', '"idempotencyKey"', {}],
  ['cut in two', '{"type":"resume","las', {}],
  ['in bytes, also when they say something', new TextEncoder().encode('{"type":"resume","lastSeq":4}'), {}],
  ['that is no JSON but looks like a list', [1], {}],
])('refuses a message %s', (_name, data, more) => {
  expect(readMessage(data)).toStrictEqual({ kind: 'refused', ...more });
});

it('tells a device all of an error that is meant for it, and nothing else', () => {
  expect(failedOf(FULL)).toStrictEqual({ kind: 'failed', error: PUBLIC });
  expect(failedOf({ ...FULL, stack: 'at line 7' } as AppError)).toStrictEqual({ kind: 'failed', error: PUBLIC });
  expect(failedOf({ code: 'INTERNAL' })).toStrictEqual({ kind: 'failed', error: { code: 'INTERNAL' } });
});

it('makes an answer of what an actor gave back', () => {
  expect(answerOf({ ok: true, value: 0 })).toStrictEqual({ kind: 'done', output: 0 });
  expect(answerOf({ ok: true, value: undefined })).toStrictEqual({ kind: 'done', output: null });
  expect(answerOf({ ok: false, error: FULL })).toStrictEqual({ kind: 'failed', error: PUBLIC });
  const needsYes = { code: 'NEEDS_YES', detail: 'asks' } as const;
  expect(answerOf({ ok: false, error: { ...needsYes, approvalId: CARD } })).toStrictEqual({
    kind: 'waiting',
    approvalId: CARD,
  });
  expect(answerOf({ ok: false, error: needsYes })).toStrictEqual({ kind: 'failed', error: { code: 'NEEDS_YES' } });
});

it('takes the detail out of a failed answer, and leaves the others as they are', () => {
  expect(withoutDetail({ kind: 'failed', error: FULL })).toStrictEqual({ kind: 'failed', error: PUBLIC });
  const done = { kind: 'done', output: { detail: 'of a task' } } as const;
  expect(withoutDetail(done)).toBe(done);
});

it('knows a stored event from a live one', () => {
  expect(isStored(ofType('task_updated', { seq: 1, at: 2 }))).toBe(true);
  expect(isStored(ofType('hello', { seq: 1 }))).toBe(false);
  expect(isStored(ofType('doc_here', { at: 2 }))).toBe(false);
});

it('knows what belongs to one line, and what nobody can give again', () => {
  const all = [
    'hello',
    'replay_done',
    'reload_needed',
    'command_answer',
    'doc_sync',
    'doc_update',
    'hand_signal',
  ] as const;
  const others = ['token_delta', 'message_snapshot', 'doc_here', 'task_updated'] as const;
  expect([...all, ...others].filter((type) => isForOneLine(ofType(type)))).toEqual(all.slice(0, 4));
  expect([...all, ...others].filter((type) => isOnlyOnce(ofType(type)))).toEqual(all.slice(4));
});

it('leaves out a text whose end was just replayed, and only that one', () => {
  const text = (id: string) => ({ messageId: id as MessageId, body: [] });
  const row = (type: string, id: string) => ({ type, messageId: id, seq: 1, at: 1 }) as unknown as StoredEvent;
  const rows = [row('message_completed', 'done'), row('message_removed', 'removed'), row('reaction_changed', 'liked')];
  const writing = ['done', 'removed', 'liked', 'new'].map(text);
  expect(stillWritten(writing, rows)).toEqual([text('liked'), text('new')]);
});
