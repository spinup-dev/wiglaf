import { type Change, transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import type { MouseEvent, ReactNode } from 'react';
import { FOCUS, PRESS } from '../controls/focus.ts';
import { ofMotion, orInstant } from '../controls/motion.ts';
import type { Act } from './act.ts';

/** The buttons of the card that asks for a yes. Its yes says "Sending" beside its ring, which no other button does. */
const BOX = `relative flex min-w-fit max-w-full shrink-0 items-center justify-center rounded-button py-4 text-center font-semibold aria-disabled:pointer-events-none ${PRESS} ${FOCUS}`;
const SIZES = {
  full: { yes: 'min-h-42 flex-1 px-16 text-row', other: 'min-h-42 px-14 text-ui' },
  row: { yes: 'min-h-36 px-16 text-row', other: 'min-h-36 px-14 text-ui' },
  line: { yes: 'min-h-32 px-12 text-row', other: 'min-h-32 px-12 text-ui' },
};
export type ActSize = keyof typeof SIZES;

/** The second press of a double click answers nothing. Without this it could land on what has come in its place. */
const once =
  (run: () => void, isOff: boolean) =>
  (event: MouseEvent): void => {
    if (!isOff && event.detail < 2) run();
  };
/** Off, but still there: the keyboard isn't thrown out of it, and comes back to it by no Tab. */
const offProps = (isOff: boolean) => (isOff ? ({ 'aria-disabled': true, tabIndex: -1 } as const) : {});

const press = (part: string, prop: string): Change => transition('yesPressed', part, prop);
const [LABEL_GOES, SENDING_COMES, RING_TURNS, OTHERS_FADE] = [
  press('label', 'opacity'),
  press('sending', 'opacity'),
  press('ring', 'turn'),
  press('other0', 'opacity'),
];
const ONE_TURN = `${(RING_TURNS.duration * 360) / Number(RING_TURNS.to)}ms`;
const Ring = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    aria-hidden
    data-move="ring"
    className="shrink-0 animate-turn"
    style={{ animationDuration: ONE_TURN }}
  >
    <circle
      cx="8"
      cy="8"
      r="6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeDasharray="25.6 12.8"
      strokeLinecap="round"
    />
  </svg>
);

const Words = ({
  move,
  isSeen,
  change,
  children,
}: {
  move: string;
  isSeen: boolean;
  change: Change;
  children: ReactNode;
}) => {
  const isReduced = useReducedMotion();
  return (
    <motion.span
      data-move={move}
      aria-hidden={!isSeen}
      initial={false}
      animate={{ opacity: isSeen ? 1 : 0 }}
      transition={orInstant(ofMotion(change), isReduced)}
      className={move === 'sending' ? 'absolute inset-0 flex items-center justify-center gap-7' : 'min-w-0'}
    >
      {children}
    </motion.span>
  );
};

export type YesButtonProps = { act: Act; size: ActSize; sending?: string | undefined; isOff?: boolean };
/** The one coral button. It says what it does, and then that it's doing it. */
export const YesButton = ({ act, size, sending, isOff = false }: YesButtonProps) => {
  const isSending = sending !== undefined;
  return (
    <button
      type="button"
      data-part="yes"
      data-move="yes"
      aria-busy={isSending}
      {...offProps(isOff || isSending)}
      onClick={once(act.onPress, isOff || isSending)}
      className={`${BOX} ${SIZES[size].yes} bg-coral text-on-coral hover:bg-coral-light ${isOff ? 'opacity-50' : ''}`}
    >
      <Words move="label" isSeen={!isSending} change={LABEL_GOES}>
        {act.label}
      </Words>
      <Words move="sending" isSeen={isSending} change={SENDING_COMES}>
        {isSending ? <Ring /> : null}
        {sending}
      </Words>
    </button>
  );
};

export type OtherButtonProps = { act: Act; size: ActSize; move?: string; isOff?: boolean };
/** Edit, and the no. While the act is on its way neither can change it any more. */
export const OtherButton = ({ act, size, move, isOff = false }: OtherButtonProps) => {
  const isReduced = useReducedMotion();
  return (
    <motion.div
      data-move={move}
      initial={false}
      animate={{ opacity: Number(isOff ? OTHERS_FADE.to : OTHERS_FADE.from) }}
      transition={orInstant(ofMotion(OTHERS_FADE), isReduced)}
      className="flex min-w-0 max-w-full shrink-0"
    >
      <button
        type="button"
        data-part="button"
        data-move={move === 'other1' ? 'no' : undefined}
        {...offProps(isOff)}
        onClick={once(act.onPress, isOff)}
        className={`${BOX} ${SIZES[size].other} bg-fill-strong text-ink hover:bg-fill-hover`}
      >
        {act.label}
      </button>
    </motion.div>
  );
};
