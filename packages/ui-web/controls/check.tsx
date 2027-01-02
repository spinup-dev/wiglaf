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
/** The mark brings its own ground while it grows. Once it has reached the edge the box takes the color over. Going back it lets go at once. */
const GROWN = 'transition-colors [transition-delay:var(--time-press)] [transition-duration:0s]';

/** A thing to tick. */
export const Check = ({ label, value, onChange, isDisabled = false }: CheckProps) => {
  const isReduced = useReducedMotion();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={value}
      aria-label={label}
      data-part="check"
      disabled={isDisabled}
      onClick={() => onChange?.(!value)}
      className={`relative flex size-20 shrink-0 items-center justify-center rounded-chip border-picked disabled:pointer-events-none disabled:opacity-50 ${FOCUS} ${value ? `border-ink bg-ink ${GROWN}` : 'border-ink-quiet'}`}
    >
      <motion.span
        aria-hidden
        data-move="check"
        initial={false}
        animate={value ? ON : OFF}
        transition={orInstant(MOVE, isReduced)}
        className={`pointer-events-none absolute flex size-20 items-center justify-center rounded-chip text-on-ink ${value ? `bg-transparent ${GROWN}` : 'bg-ink'}`}
      >
        <Icon name="check" size={14} />
      </motion.span>
    </button>
  );
};
