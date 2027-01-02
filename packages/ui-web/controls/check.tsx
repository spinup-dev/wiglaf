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
};

const GROWS = transition('choose', 'check', 'scale');
const SHOWS = transition('choose', 'check', 'opacity');
const MOVE = { scale: ofMotion(GROWS, GROWS.delay), opacity: ofMotion(SHOWS, SHOWS.delay) };
const ON = { opacity: 1, scale: 1 };
const OFF = { opacity: 0, scale: Number(GROWS.from) };
/** The box takes the color once the mark has grown to its edge. Going back it lets go at once. */
const FILLED = 'border-ink bg-ink transition-colors [transition-delay:var(--time-press)] [transition-duration:0s]';

/** A thing to tick. */
export const Check = ({ label, value, onChange, isDisabled = false }: CheckProps) => {
  const isReduced = useReducedMotion();
  return (
    <span
      data-part="check"
      className={`relative flex size-20 shrink-0 items-center justify-center rounded-chip border-picked ${value ? FILLED : 'border-ink-quiet'} ${isDisabled ? 'opacity-50' : ''}`}
    >
      <input
        type="checkbox"
        aria-label={label}
        checked={value}
        disabled={isDisabled}
        onChange={(event) => onChange?.(event.target.checked)}
        className={`absolute size-20 cursor-pointer appearance-none rounded-chip disabled:pointer-events-none ${FOCUS}`}
      />
      <motion.span
        aria-hidden
        data-move="check"
        initial={false}
        animate={value ? ON : OFF}
        transition={orInstant(MOVE, isReduced)}
        className="pointer-events-none absolute flex size-18 items-center justify-center rounded-chip bg-ink text-on-ink"
      >
        <Icon name="check" size={14} />
      </motion.span>
    </span>
  );
};
