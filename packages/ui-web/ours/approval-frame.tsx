import { transition } from '@app/tokens';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { type ReactNode, useId, useRef } from 'react';
import { ofMotion, orInstant } from '../controls/motion.ts';
import { type ApprovalAsk, ApprovalQuestion } from './approval-ask.tsx';
import { foldOf, useCursorStays, useFold } from './approval-moves.ts';
import { type ApprovalOutcome, Outcome } from './approval-outcome.tsx';

type AskedState =
  | { kind: 'waiting' }
  /** The act is on its way. `label` takes the place of the yes, and nothing can be pressed twice. */
  | { kind: 'sending'; label: string }
  /** No line. Everything can be read, and only the yes has to wait. */
  | { kind: 'offline'; label: string };
export type ApprovalState = AskedState | ApprovalOutcome;

export type ApprovalFrameProps = ApprovalAsk & {
  state?: ApprovalState;
  /** It has just come, in front of the person: it rises once, and its figure looks up. */
  isNew?: boolean;
  /** The person opened it, so the cursor lands on its heading, and a stray Enter sends nothing. Leave it out for a card that comes by itself. */
  takesCursor?: boolean;
};

const RISES = {
  y: transition('yesCardComes', 'card', 'y'),
  opacity: transition('yesCardComes', 'card', 'opacity'),
};
type Kind = ApprovalOutcome['kind'] | 'asked';
/** Coral only while it asks. What has become a line lies flat, and what still needs an answer is a box. */
const GROUND: Record<Kind, string> = {
  asked: 'border-coral-edge bg-approval',
  sent: 'border-line bg-panel',
  already: 'border-line bg-panel',
  refused: 'border-line bg-panel',
  ranOut: 'border-line bg-panel shadow-rest',
  changed: 'border-line bg-panel shadow-rest',
  notSure: 'border-line bg-panel shadow-rest',
};

type PageProps = { kind: Kind; children: ReactNode };
/** What the card says now. What it said before goes out behind it, and can't be pressed any more. */
const Page = ({ kind, children }: PageProps) => {
  const isReduced = useReducedMotion();
  const isPresent = useIsPresent();
  return (
    <motion.div
      data-move={kind === 'asked' ? 'all' : 'done'}
      data-now={isPresent || undefined}
      inert={!isPresent}
      variants={{
        out: { opacity: 0 },
        in: { opacity: 1, transition: orInstant(ofMotion(foldOf(kind).comes), isReduced) },
        // By now the card knows what it has become, and that says how the old words go.
        gone: (next: Kind) => ({
          opacity: 0,
          transition: orInstant(ofMotion(foldOf(next).goes), isReduced),
        }),
      }}
      initial="out"
      animate="in"
      exit="gone"
      className={isPresent ? 'relative' : 'absolute inset-x-0 top-0'}
    >
      {children}
    </motion.div>
  );
};

const isAsked = (state: ApprovalState): state is AskedState =>
  state.kind === 'waiting' || state.kind === 'sending' || state.kind === 'offline';
const Inside = ({
  ask,
  state,
  titleId,
  isNew,
}: {
  ask: ApprovalAsk;
  state: ApprovalState;
  titleId: string;
  isNew: boolean;
}) =>
  isAsked(state) ? (
    <ApprovalQuestion
      ask={ask}
      titleId={titleId}
      isNew={isNew}
      sending={state.kind === 'sending' ? state.label : undefined}
      offline={state.kind === 'offline' ? state.label : undefined}
    />
  ) : (
    <Outcome outcome={state} titleId={titleId} />
  );

const colorMoves = (kind: Kind) => {
  const { delay, duration } = foldOf(kind).color;
  return { transitionDelay: `${delay}ms`, transitionDuration: `${duration}ms` };
};

/** The card that asks for your yes. The approvals block fills it, and nothing else draws one. */
export const ApprovalFrame = ({
  state = { kind: 'waiting' },
  isNew = false,
  takesCursor = false,
  ...ask
}: ApprovalFrameProps) => {
  const card = useRef<HTMLElement>(null);
  const titleId = useId();
  const isReduced = useReducedMotion();
  const kind = isAsked(state) ? 'asked' : state.kind;
  useFold(card, kind);
  useCursorStays(card, kind, takesCursor);
  return (
    <motion.section
      ref={card}
      aria-labelledby={titleId}
      aria-live="polite"
      data-part="approval"
      data-move="card"
      initial={isNew && !isReduced ? { opacity: Number(RISES.opacity.from), y: Number(RISES.y.from) } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ y: ofMotion(RISES.y), opacity: ofMotion(RISES.opacity) }}
      style={colorMoves(kind)}
      className={`relative min-w-0 shrink-0 overflow-hidden rounded-button border text-start text-ink transition-[background-color,border-color] ease-press ${GROUND[kind]}`}
    >
      <AnimatePresence initial={false} custom={kind}>
        <Page key={kind} kind={kind}>
          <Inside ask={ask} state={state} titleId={titleId} isNew={isNew} />
        </Page>
      </AnimatePresence>
    </motion.section>
  );
};
