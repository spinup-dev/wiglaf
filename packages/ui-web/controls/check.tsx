import { transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import { FOCUS } from './focus.ts';
import { Icon } from './icon.tsx';
import { ofMotion, orInstant } from './motion.ts';

export type CheckProps = {
  /** Also read by a screen reader. */
  label: string;
  value: boolean;
  onChange?: (next: boolean) => void;
  isDisabled?: boolean;
  move?: string;
};

const SCALE = transition('choose', 'check', 'scale');
const OPACITY = transition('choose', 'check', 'opacity');
const FROM_SCALE = Number(SCALE.from);
const CHECK_TRANSITION = {
  scale: ofMotion(SCALE, SCALE.delay),
  opacity: ofMotion(OPACITY, OPACITY.delay),
};

/** A thing to tick. */
export const Check = ({ label, value, onChange, isDisabled = false, move }: CheckProps) => {
  const isReduced = useReducedMotion();
  return (
    <span
      data-part="check"
      className={`relative flex shrink-0 size-20 rounded-chip items-center justify-center border-picked ${
        value ? 'bg-ink border-ink' : 'bg-transparent border-ink-quiet'
      } ${isDisabled ? 'opacity-50' : ''}`}
    >
      <input
        type="checkbox"
        aria-label={label}
        value=""
        checked={value}
        disabled={isDisabled}
        onChange={(event) => onChange?.(event.target.checked)}
        className={`absolute size-20 cursor-pointer appearance-none rounded-chip bg-transparent disabled:pointer-events-none ${FOCUS}`}
      />
      <motion.span
        aria-hidden
        data-move={move}
        initial={false}
        animate={value ? { opacity: 1, scale: 1 } : { opacity: 0, scale: FROM_SCALE }}
        transition={orInstant(CHECK_TRANSITION, isReduced)}
        className="pointer-events-none absolute flex size-20 items-center justify-center rounded-chip bg-ink text-on-ink"
      >
        <Icon name="check" size={14} />
      </motion.span>
    </span>
  );
};
