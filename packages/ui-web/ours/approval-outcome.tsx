import { transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button, Face, Icon } from '../controls/index.ts';
import { ofMotion, orInstant } from '../controls/motion.ts';
import type { Act } from './act.ts';
import { OtherButton } from './act-button.tsx';
import { NEWS } from './approval-moves.ts';

/** What became of it. The card says what is true, and asks for nothing that's over. */
export type ApprovalOutcome =
  /** `link` is Undo while it can still be undone, or a way to what was sent. */
  | { kind: 'sent' | 'already'; label: string; detail?: string; link?: Act }
  | { kind: 'refused'; label: string; link?: Act }
  | { kind: 'ranOut'; label: string; detail: string; again: Act; leave: Act }
  | { kind: 'changed'; label: string; detail: string; read: Act }
  /** An act that stopped halfway. Only a person knows what happened, and `look` decides nothing. */
  | { kind: 'notSure'; label: string; detail: string; did: Act; didNot: Act; look?: Act };

export type OutcomeProps = { outcome: ApprovalOutcome; titleId: string };

const WORDS = 'min-w-0 leading-140 wrap-anywhere';
const ROUND = 'relative flex shrink-0 items-center justify-center rounded-full';
const TICK = transition('yesPressed', 'tick', 'scale');

const Tick = ({ children }: { children: ReactNode }) => {
  const isReduced = useReducedMotion();
  return (
    <motion.span
      data-move="tick"
      className="flex shrink-0"
      initial={{ scale: Number(TICK.from) }}
      animate={{ scale: Number(TICK.to) }}
      transition={orInstant(ofMotion(TICK, NEWS), isReduced)}
    >
      {children}
    </motion.span>
  );
};

type LineOutcome = Extract<ApprovalOutcome, { kind: 'sent' | 'already' | 'refused' }>;
const LineSign = ({ kind }: { kind: LineOutcome['kind'] }) => {
  if (kind === 'refused')
    return (
      <span className="flex shrink-0 text-ink-quiet">
        <Icon name="hand" size={18} />
      </span>
    );
  return (
    <span
      className={`${ROUND} size-32 ${kind === 'sent' ? 'bg-mint-tint text-mint-text' : 'bg-fill-strong text-ink-soft'}`}
    >
      <Tick>
        <Icon name="check" size={16} />
      </Tick>
    </span>
  );
};
const Line = ({ outcome, titleId }: { outcome: LineOutcome; titleId: string }) => (
  <div className="relative flex min-h-56 items-center gap-12 px-14 py-9">
    <LineSign kind={outcome.kind} />
    <div className="relative flex min-w-0 flex-1 flex-col">
      <h2 id={titleId} className={`${WORDS} rounded-mark text-row focus-visible:focus-ring`}>
        {outcome.label}
      </h2>
      {outcome.kind !== 'refused' && outcome.detail ? (
        <p className={`${WORDS} text-ink-quiet text-small`}>{outcome.detail}</p>
      ) : null}
    </div>
    {outcome.link ? <OtherButton act={outcome.link} size="line" /> : null}
  </div>
);

type BoxOutcome = Exclude<ApprovalOutcome, LineOutcome>;
const BoxSign = ({ kind }: { kind: BoxOutcome['kind'] }) => {
  if (kind === 'notSure') return <Face trade="main" size={36} />;
  return (
    <span
      className={`${ROUND} size-36 ${kind === 'ranOut' ? 'bg-amber-tint text-amber-text' : 'bg-fill-strong text-ink-soft'}`}
    >
      <Icon name={kind === 'ranOut' ? 'clock' : 'pencil'} size={18} />
    </span>
  );
};
/** Side by side and equally wide, until the words need more room than that. */
const SIDE_BY_SIDE = 'relative flex shrink-0 flex-wrap gap-8 *:min-w-fit *:flex-1';
const Answers = ({ outcome }: { outcome: BoxOutcome }) => {
  if (outcome.kind === 'changed')
    return (
      <div className="relative flex shrink-0 flex-col">
        <Button label={outcome.read.label} kind="primary" onPress={outcome.read.onPress} />
      </div>
    );
  if (outcome.kind === 'ranOut')
    return (
      <div className={SIDE_BY_SIDE}>
        <Button label={outcome.again.label} onPress={outcome.again.onPress} />
        <Button label={outcome.leave.label} onPress={outcome.leave.onPress} />
      </div>
    );
  return (
    <div className={`${SIDE_BY_SIDE} *:px-6`}>
      <Button label={outcome.did.label} onPress={outcome.did.onPress} />
      <Button label={outcome.didNot.label} onPress={outcome.didNot.onPress} />
      {outcome.look ? <Button label={outcome.look.label} onPress={outcome.look.onPress} /> : null}
    </div>
  );
};
const Box = ({ outcome, titleId }: { outcome: BoxOutcome; titleId: string }) => (
  <div className="relative flex flex-col gap-12 p-16">
    <div className="relative flex shrink-0 items-center gap-12">
      <BoxSign kind={outcome.kind} />
      <div className="relative flex min-w-0 flex-1 flex-col gap-1">
        <h2 id={titleId} className={`${WORDS} rounded-mark font-semibold text-lead focus-visible:focus-ring`}>
          {outcome.label}
        </h2>
        <p className={`${WORDS} text-ink-soft text-small`}>{outcome.detail}</p>
      </div>
    </div>
    <Answers outcome={outcome} />
  </div>
);

const isLine = (outcome: ApprovalOutcome): outcome is LineOutcome =>
  outcome.kind === 'sent' || outcome.kind === 'already' || outcome.kind === 'refused';
export const Outcome = ({ outcome, titleId }: OutcomeProps) =>
  isLine(outcome) ? <Line outcome={outcome} titleId={titleId} /> : <Box outcome={outcome} titleId={titleId} />;
