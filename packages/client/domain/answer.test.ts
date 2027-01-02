import { expect, it } from 'vitest';
import { z } from 'zod';
import { answerOf, outputOf, readEvent, readJson, refusalOf } from './answer.ts';

it('reads what a command answered', () => {
  expect(answerOf(200, { output: [1] })).toEqual({ kind: 'done', output: [1] });
  expect(answerOf(200, {})).toEqual({ kind: 'done', output: undefined });
  expect(answerOf(202, { approvalId: 'card-1' })).toEqual({ kind: 'waiting', approvalId: 'card-1' });
  expect(answerOf(202, {})).toBeNull();
  expect(answerOf(299, null)).toEqual({ kind: 'done', output: undefined });
  expect(answerOf(300, null)).toBeNull();
});

it('keeps the reason of a refusal and drops what is only for a log', () => {
  const error = { code: 'RATE_LIMITED', retryAt: 7, detail: 'of the inside' };
  expect(refusalOf(429, { error })).toEqual({ kind: 'failed', error: { code: 'RATE_LIMITED', retryAt: 7 } });
  expect(answerOf(500, { error: { code: 'INTERNAL' } })).toEqual({ kind: 'failed', error: { code: 'INTERNAL' } });
});

it('makes a reason of a status alone, and none when something in between answered', () => {
  expect(refusalOf(401, 'Sign in')).toEqual({ kind: 'failed', error: { code: 'NOT_SIGNED_IN' } });
  for (const status of [400, 499])
    expect(refusalOf(status, null)).toEqual({ kind: 'failed', error: { code: 'INTERNAL' } });
  for (const status of [302, 399, 500, 502]) expect(refusalOf(status, '<html>')).toBeNull();
  expect(refusalOf(404, { error: { code: 'NEVER_HEARD_OF' } })).toEqual({
    kind: 'failed',
    error: { code: 'INTERNAL' },
  });
});

it('takes a body only in its shape', () => {
  const shape = z.object({ text: z.string() });
  expect(outputOf(shape, 201, { text: 'a' })).toEqual({ kind: 'done', output: { text: 'a' } });
  expect(outputOf(shape, 200, { text: 1 })).toBeNull();
  expect(outputOf(shape, 199, { text: 'a' })).toBeNull();
  expect(outputOf(shape, 403, { error: { code: 'NOT_ALLOWED' } })).toMatchObject({ error: { code: 'NOT_ALLOWED' } });
});

it('reads a message, or only its number, or nothing', () => {
  expect(readEvent('{"type":"replay_done","seq":4,"more":1}')).toEqual({ event: { type: 'replay_done', seq: 4 } });
  expect(readEvent('{"type":"of_tomorrow","seq":4,"at":1}')).toEqual({ event: null, seq: 4 });
  for (const text of ['{"type":"of_tomorrow"}', '{"seq":-1,"at":1}', '{"seq":1.5,"at":1}', 'null', '{', '[]'])
    expect(readEvent(text)).toBeNull();
  expect(readJson('{')).toBeUndefined();
  expect(readJson('{"a":1}')).toEqual({ a: 1 });
});
