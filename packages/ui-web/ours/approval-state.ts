import type { Act } from './act.ts';

/** What became of it. The card says what is true, and asks for nothing that's over. */
export type ApprovalOutcome =
  /** `link` is Undo while it can still be undone, or a way to what was sent. */
  | { kind: 'sent' | 'already'; label: string; detail?: string; link?: Act }
  | { kind: 'refused'; label: string; link?: Act }
  | { kind: 'ranOut'; label: string; detail: string; again: Act; leave: Act }
  | { kind: 'changed'; label: string; detail: string; read: Act }
  /** An act that stopped halfway. Only a person knows what happened, and `look` decides nothing. */
  | { kind: 'notSure'; label: string; detail: string; did: Act; didNot: Act; look?: Act };

export type AskedState =
  | { kind: 'waiting' }
  /** The act is on its way. `label` takes the place of the yes, and nothing can be pressed twice. */
  | { kind: 'sending'; label: string }
  /** No line. Everything can be read, and only the yes has to wait. */
  | { kind: 'offline'; label: string };
export type ApprovalState = AskedState | ApprovalOutcome;

/** What the card does: it asks, whether or not it can be answered now, or it says what became of it. */
export type ApprovalKind = ApprovalOutcome['kind'] | 'asked';
