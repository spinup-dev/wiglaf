import { transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import { FOCUS } from './focus.ts';
import { ofMotion, orInstant } from './motion.ts';

export type SwitchProps = {
  /** Also read by a screen reader. */
  label: string;
  value: boolean;
  onChange?: (next: boolean) => void;
  isDisabled?: boolean;
  move?: string;
};

const DOT_CHANGE = transition('choose', 'switch-dot', 'x');
const DOT_TRAVEL = Number(DOT_CHANGE.to);
const DOT_MOVE = ofMotion(DOT_CHANGE, DOT_CHANGE.delay);

/** On or off, at once. */
export const Switch = ({ label, value, onChange, isDisabled = false, move }: SwitchProps) => {
  const isReduced = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      data-part="switch"
      data-move={move}
      disabled={isDisabled}
      onClick={() => onChange?.(!value)}
      className={`relative flex shrink-0 w-40 h-24 rounded-full border p-2 justify-start items-center transition-colors time-press ease-press disabled:pointer-events-none disabled:opacity-50 ${FOCUS} ${
        value ? 'bg-mint-light border-mint-deep' : 'bg-fill-strong border-line'
      }`}
    >
      <motion.span
        aria-hidden
        data-move={move ? `${move}-dot` : undefined}
        initial={false}
        animate={{ x: value ? DOT_TRAVEL : 0 }}
        transition={orInstant(DOT_MOVE, isReduced)}
        className={`relative flex shrink-0 size-18 rounded-full transition-colors time-press ease-press ${
          value ? 'bg-on-hue' : 'bg-ink-quiet'
        }`}
      />
    </button>
  );
};
