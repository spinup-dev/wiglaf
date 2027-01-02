import type { Approval, ApprovalStatus, Millis, Result } from '../../protocol/src/index.ts';
import { fail, ok } from './core.ts';

export type Card = Pick<Approval, 'argsHash' | 'status' | 'expiresAt' | 'replacedBy'>;
export type Decision = { decision: 'approve' | 'deny'; argsHash: string };

/** What a yes or a no does to a card: once, in time, and only for the act that the card shows. */
export const decideCard = (
  card: Card | undefined,
  { decision, argsHash }: Decision,
  now: Millis,
): Result<ApprovalStatus> => {
  if (!card) return fail('NOT_FOUND', 'no such card');
  if (card.replacedBy) return fail('CONFLICT', 'the card was edited', { replacedBy: card.replacedBy });
  if (card.status === 'expired' || (card.status === 'pending' && now >= card.expiresAt)) {
    return fail('EXPIRED', 'the card ran out');
  }
  if (card.status !== 'pending') return fail('APPROVAL_ALREADY_DECIDED', `the card is ${card.status}`);
  if (card.argsHash !== argsHash) return fail('APPROVAL_ARGS_MISMATCH', 'the yes is for another act');
  return ok(decision === 'approve' ? 'approved' : 'denied');
};
