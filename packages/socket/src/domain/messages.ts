import {
  type AppError,
  type ClientCommand,
  type CommandAnswer,
  type Result,
  type ServerEvent,
  type StoredEvent,
  schemas,
} from '../../../protocol/src/index.ts';
import type { Writing } from './ports.ts';

const shape = schemas.server.ClientCommand;
type Failed = Extract<CommandAnswer, { kind: 'failed' }>;
export type Heard = { kind: 'command'; command: ClientCommand } | { kind: 'refused'; idempotencyKey?: string };

const jsonOf = (data: unknown): unknown => {
  if (typeof data !== 'string') return undefined;
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
};
const keyOf = (said: unknown): string | undefined => {
  if (typeof said !== 'object' || said === null || !('idempotencyKey' in said)) return undefined;
  return typeof said.idempotencyKey === 'string' ? said.idempotencyKey : undefined;
};
/** A message that wire.ts doesn't have is refused. With a key it's answered, or a newer client would wait for ever. */
export const readMessage = (data: unknown): Heard => {
  const said = jsonOf(data);
  const read = shape.safeParse(said);
  if (read.success) return { kind: 'command', command: read.data };
  const idempotencyKey = keyOf(said);
  return { kind: 'refused', ...(idempotencyKey === undefined ? {} : { idempotencyKey }) };
};

/** Only what a device may know. It names each field, so nothing that a later error carries slips through. */
export const failedOf = ({
  code,
  retryAt,
  current,
  approvalId,
  replacedBy,
  cap,
}: Omit<AppError, 'detail'>): Failed => ({
  kind: 'failed',
  error: {
    code,
    ...(retryAt === undefined ? {} : { retryAt }),
    ...(current === undefined ? {} : { current }),
    ...(approvalId === undefined ? {} : { approvalId }),
    ...(replacedBy === undefined ? {} : { replacedBy }),
    ...(cap === undefined ? {} : { cap }),
  },
});
/** NEEDS_YES isn't a fault: a card waits. */
export const answerOf = (result: Result<unknown>): CommandAnswer => {
  if (result.ok) return { kind: 'done', output: result.value ?? null };
  const { code, approvalId } = result.error;
  return code === 'NEEDS_YES' && approvalId !== undefined ? { kind: 'waiting', approvalId } : failedOf(result.error);
};
export const withoutDetail = (answer: CommandAnswer): CommandAnswer =>
  answer.kind === 'failed' ? failedOf(answer.error) : answer;

export const isStored = (event: ServerEvent): event is StoredEvent => 'seq' in event && 'at' in event;
const LINES_OWN: ReadonlySet<ServerEvent['type']> = new Set([
  'hello',
  'replay_done',
  'reload_needed',
  'command_answer',
]);
/** What only a line says to its own device. Told to everyone, somebody would read another's answer. */
export const isForOneLine = ({ type }: ServerEvent): boolean => LINES_OWN.has(type);
const ONLY_ONCE: ReadonlySet<ServerEvent['type']> = new Set(['doc_sync', 'doc_update', 'hand_signal']);
/** What neither `ui_events` nor `writing()` can give again. Without it two people's documents would drift apart. */
export const isOnlyOnce = ({ type }: ServerEvent): boolean => ONLY_ONCE.has(type);

/** The row of a finished text can be read a moment before the actor takes the text out of `writing()`. The row is right. */
export const stillWritten = (writing: readonly Writing[], replayed: readonly StoredEvent[]): readonly Writing[] => {
  const over = new Set(
    replayed.flatMap((row) =>
      row.type === 'message_completed' || row.type === 'message_removed' ? [row.messageId] : [],
    ),
  );
  return writing.filter(({ messageId }) => !over.has(messageId));
};
