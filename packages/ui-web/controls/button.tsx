import { transition } from '@app/tokens';
import type { IconName } from '@app/tokens/web';
import { motion, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useRef } from 'react';
import { FOCUS, PRESS } from './focus.ts';
import { Icon } from './icon.tsx';
import { ofMotion, orInstant } from './motion.ts';
import { onlyWhileSeen } from './seen.ts';

export type ButtonProps = {
  /** Also when only the icon shows: a screen reader says it. */
  label: string;
  kind?: 'plain' | 'primary' | 'yes' | 'bare';
  size?: 'normal' | 'main';
  icon?: IconName;
  /** The icon alone, in a square. */
  isIconOnly?: boolean;
  state?: 'ready' | 'working' | 'done';
  isDisabled?: boolean;
  /** The one that changes nothing, such as Keep it. A dialog gives it the keyboard first. */
  isSafe?: boolean;
  onPress?: () => void;
};
const KINDS = {
  plain: 'bg-fill-strong text-ink hover:bg-fill-hover',
  primary: 'bg-ink text-on-ink hover:bg-ink-soft',
  yes: 'bg-coral text-on-coral hover:bg-coral-light',
  bare: 'text-ink hover:bg-fill',
};
const SIZES = { normal: 'h-36 px-14 text-ui', main: 'h-42 px-16 text-row' };

/** When the ring goes and the check comes, counted from the press in the drawing. Here they count from the news. */
const NEWS = transition('button', 'busy', 'opacity', 1).delay;
const REST = transition('button', 'done', 'opacity', 1).delay;
const MOVES = {
  label: {
    ready: ofMotion(transition('button', 'label', 'opacity', 1), REST),
    working: ofMotion(transition('button', 'label', 'opacity', 0)),
    done: ofMotion(transition('button', 'label', 'opacity', 0), NEWS),
  },
  busy: {
    ready: ofMotion(transition('button', 'busy', 'opacity', 1), NEWS),
    working: ofMotion(transition('button', 'busy', 'opacity', 0)),
    done: ofMotion(transition('button', 'busy', 'opacity', 1), NEWS),
  },
  done: {
    ready: ofMotion(transition('button', 'done', 'opacity', 1), REST),
    working: ofMotion(transition('button', 'done', 'opacity', 1), REST),
    done: ofMotion(transition('button', 'done', 'opacity', 0), NEWS),
  },
};
/** Work that's done before this shows no ring at all. */
const TURN = transition('button', 'ring', 'turn').delay;
const Ring = () => {
  const ring = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => (ring.current ? onlyWhileSeen(ring.current, ring.current.getAnimations()) : undefined), []);
  return (
    <svg
      ref={ring}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden
      data-move="ring"
      className="animate-turn"
      style={{ animationDelay: `${TURN}ms` }}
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
};

/** Anything you press. While it works, its words give way to a ring, and its width stays. */
export const Button = ({
  label,
  kind = 'plain',
  size = 'normal',
  icon,
  isIconOnly = false,
  state = 'ready',
  isDisabled = false,
  isSafe = false,
  onPress,
}: ButtonProps) => {
  const isReduced = useReducedMotion();
  const fades = (part: keyof typeof MOVES, isSeen: boolean) => ({
    'data-move': part,
    initial: false,
    animate: { opacity: isSeen ? 1 : 0 },
    transition: orInstant(MOVES[part][state], isReduced),
  });
  const middle = 'absolute inset-0 flex items-center justify-center';
  return (
    <button
      type="button"
      data-part={kind === 'primary' || kind === 'yes' ? kind : 'button'}
      data-move="button"
      data-safe={isSafe || undefined}
      aria-label={isIconOnly ? label : undefined}
      aria-busy={state === 'working'}
      disabled={isDisabled}
      onClick={state === 'ready' ? onPress : undefined}
      className={`relative flex shrink-0 items-center justify-center rounded-button font-semibold disabled:pointer-events-none disabled:opacity-50 ${PRESS} ${FOCUS} ${isIconOnly ? 'size-36' : SIZES[size]} ${KINDS[kind]}`}
    >
      <motion.span {...fades('label', state === 'ready')} className="flex items-center gap-7">
        {icon ? <Icon name={icon} size={18} /> : null}
        {isIconOnly ? null : label}
      </motion.span>
      <motion.span {...fades('busy', state === 'working')} className={middle}>
        {state === 'working' ? <Ring /> : null}
      </motion.span>
      <motion.span {...fades('done', state === 'done')} className={middle}>
        <Icon name="check" size={18} />
      </motion.span>
    </button>
  );
};
