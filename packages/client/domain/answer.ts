import { z } from 'zod';
import {
  type AppError,
  type CommandAnswer,
  type ErrorCode,
  type ServerEvent,
  schemas,
} from '../../protocol/src/index.ts';

/** An error as a screen gets it: without the detail for the log. */
export type Refusal = Omit<AppError, 'detail'>;
type Failed = Extract<CommandAnswer, { kind: 'failed' }>;
export const failed = (code: ErrorCode): Failed => ({ kind: 'failed', error: { code } });

/** contracts/protocol has the shape of an answer only inside its message, so a body from HTTP is read as if it came over the line. */
const readAnswer = (answer: unknown): CommandAnswer | null => {
  const read = schemas.client.ServerEvent.safeParse({ type: 'command_answer', idempotencyKey: '-', answer });
  return read.success && read.data.type === 'command_answer' ? read.data.answer : null;
};
const isGood = (status: number): boolean => status >= 200 && status < 300;
const fieldOf = (body: unknown, name: string): unknown =>
  typeof body === 'object' && body !== null && name in body ? (body as Record<string, unknown>)[name] : undefined;

/** Why a route refused. null: nothing of ours answered, such as a proxy in between, so nobody knows what became of it. */
export const refusalOf = (status: number, body: unknown): Failed | null => {
  const read = readAnswer({ kind: 'failed', error: fieldOf(body, 'error') });
  if (read?.kind === 'failed') return read;
  if (status === 401) return failed('NOT_SIGNED_IN');
  return status >= 400 && status < 500 ? failed('INTERNAL') : null;
};
/** What a command answered over HTTP. */
export const answerOf = (status: number, body: unknown): CommandAnswer | null => {
  if (status === 202) return readAnswer({ kind: 'waiting', approvalId: fieldOf(body, 'approvalId') });
  return isGood(status) ? { kind: 'done', output: fieldOf(body, 'output') } : refusalOf(status, body);
};
/** What a route with a body of its own gave, checked against its shape. */
export const outputOf = <T>(shape: z.ZodType<T>, status: number, body: unknown): CommandAnswer<T> | null => {
  if (!isGood(status)) return refusalOf(status, body);
  const read = shape.safeParse(body);
  return read.success ? { kind: 'done', output: read.data } : null;
};

/** Reads a text that may be broken. undefined when it is. */
export const readJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
const numbered = z.object({ seq: z.int().nonnegative(), at: z.number() });
/** One message of the line. `event: null` is a kept one that this version can't read: its number still counts. */
export type Heard = { event: ServerEvent } | { event: null; seq: number };
export const readEvent = (text: string): Heard | null => {
  const message = readJson(text);
  const read = schemas.client.ServerEvent.safeParse(message);
  if (read.success) return { event: read.data };
  const kept = numbered.safeParse(message);
  return kept.success ? { event: null, seq: kept.data.seq } : null;
};
