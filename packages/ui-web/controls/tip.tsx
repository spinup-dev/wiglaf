import { transition } from '@app/tokens';
import { type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';

export type TipProps = {
  text: string;
  move?: string;
  /** The sign it belongs to. The sign says its own name to a screen reader. */
  children: ReactNode;
};

const COMES = transition('tip', 'tip0', 'opacity', 0);
const SINKS = transition('tip', 'tip0', 'y');
const GOES = transition('tip', 'tip0', 'opacity', 1);
const NEXT = transition('tip', 'tip1', 'opacity');
const ease = (name: 'press' | 'arrive') => `var(--ease-${name})`;

type Stand = 'out' | 'waiting' | 'next' | 'focus';
/** How it comes in each case: after a rest, right after the one beside it, or at once for the keyboard. */
const LOOKS: Record<Stand, CSSProperties> = {
  out: {
    opacity: 0,
    translate: `0 ${SINKS.from}px`,
    transition: `opacity ${GOES.duration}ms ${ease('press')}, translate 0s ${GOES.duration}ms`,
  },
  waiting: {
    opacity: 1,
    transition: `opacity ${COMES.duration}ms ${ease('press')} ${COMES.delay}ms, translate ${SINKS.duration}ms ${ease('arrive')} ${SINKS.delay}ms`,
  },
  next: {
    opacity: 1,
    transition: `opacity ${NEXT.duration}ms ${ease('press')} ${NEXT.delay - GOES.delay}ms`,
  },
  focus: { opacity: 1, transition: `opacity ${NEXT.duration}ms ${ease('press')}` },
};
/** When the last one went. The next sign within the same wait answers at once. */
let lastShown = Number.NEGATIVE_INFINITY;

const Bubble = ({ text, move, style }: { text: string; move?: string | undefined; style?: CSSProperties }) => (
  <span
    role="tooltip"
    data-part="tip"
    data-move={move}
    style={style}
    className="relative flex shrink-0 whitespace-nowrap rounded-chip bg-ink px-10 py-6 font-medium text-on-ink text-small"
  >
    {text}
  </span>
);

/** The name of a sign, after 0.4 seconds. The next sign beside it answers at once. */
export const Tip = ({ text, move, children }: TipProps) => {
  const [stand, setStand] = useState<Stand>('out');
  const since = useRef(0);
  const come = (how: Stand) => {
    since.current = performance.now();
    setStand(how);
  };
  const go = () => {
    const now = performance.now();
    if (stand !== 'out' && (stand !== 'waiting' || now - since.current >= COMES.delay)) lastShown = now;
    setStand('out');
  };
  const enter = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') come(performance.now() - lastShown <= COMES.delay ? 'next' : 'waiting');
  };
  const focus = (event: FocusEvent) => {
    if (event.target.matches(':focus-visible')) come('focus');
  };
  useEffect(() => {
    if (stand === 'out') return undefined;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStand('out');
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [stand]);
  return (
    <span
      role="presentation"
      className="relative flex shrink-0"
      onPointerEnter={enter}
      onPointerLeave={go}
      onPointerDown={go}
      onFocus={focus}
      onBlur={go}
    >
      {children}
      <span
        aria-hidden={stand === 'out'}
        className="pointer-events-none absolute inset-x-0 top-full z-10 mt-10 flex justify-center"
      >
        <Bubble text={text} move={move} style={LOOKS[stand]} />
      </span>
    </span>
  );
};
