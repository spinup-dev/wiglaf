import { transition } from '@app/tokens';
import { useReducedMotion } from 'motion/react';
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { RISES, rise, whenGone } from './rise.ts';

export type TipProps = {
  text: string;
  move?: string;
  /** The sign it belongs to. The sign says its own name to a screen reader. Without one, the hint is simply there. */
  children?: ReactNode;
};

const COMES = transition('tip', 'tip0', 'opacity', 0);
const SINKS = transition('tip', 'tip0', 'y');
const GOES = transition('tip', 'tip0', 'opacity', 1);
const NEXT = transition('tip', 'tip1', 'opacity');
const ease = (name: 'press' | 'arrive') => `var(--ease-${name})`;

type Stand = 'out' | 'rested' | 'next' | 'focus';
/** How it comes in each case: after a rest, right after the one beside it, or at once for the keyboard. */
const LOOKS: Record<Stand, CSSProperties> = {
  out: {
    opacity: 0,
    translate: `0 ${SINKS.from}px`,
    transition: `opacity ${GOES.duration}ms ${ease('press')}, translate 0s ${GOES.duration}ms`,
  },
  rested: {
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

type BubbleProps = { text: string; move?: string | undefined; style?: CSSProperties };
const Bubble = ({ text, move, style }: BubbleProps) => (
  <span
    role="tooltip"
    data-part="tip"
    data-move={move}
    style={style}
    className={`relative flex w-max shrink-0 rounded-chip bg-ink px-10 py-6 font-medium text-on-ink text-small ${RISES}`}
  >
    {text}
  </span>
);

type Parts = { sign: RefObject<HTMLElement | null>; place: RefObject<HTMLElement | null> };
/** Puts the hint over the page while it shows. The rest of the time it isn't in the page at all, so it makes nothing wider. */
const lifterOf = ({ sign, place }: Parts, onGone: () => void) => {
  let letGo: (() => void) | undefined;
  const lower = () => {
    letGo?.();
    letGo = undefined;
    if (place.current) place.current.hidden = true;
  };
  const raise = () => {
    const [box, hint] = [place.current, place.current?.firstElementChild];
    if (letGo || !box || !(hint instanceof HTMLElement)) return;
    box.hidden = false;
    const stops = [rise(hint, { place: box, isAsWide: false }), whenGone(sign.current, onGone)];
    letGo = () => {
      for (const stop of stops) stop();
      if (hint.popover) hint.hidePopover();
    };
    // The browser has to draw it see-through once. Only from there can it fade in.
    getComputedStyle(hint).getPropertyValue('opacity');
  };
  return { raise, lower };
};

/** The wait is part of the movement. Somebody who asked for less motion has no movement, but waits as long, so a timer does it. */
const useStand = ({ sign, place }: Parts): Stand => {
  const [stand, setStand] = useState<Stand>('out');
  const isReduced = useReducedMotion();
  useEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;
    let seenFrom = Number.POSITIVE_INFINITY;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const turn = (next: Stand, inMs = 0) => {
      clearTimeout(wait);
      seenFrom = next === 'out' ? Number.POSITIVE_INFINITY : performance.now() + inMs;
      if (next === 'out') wait = setTimeout(hint.lower, GOES.duration);
      else hint.raise();
      setStand(next);
    };
    const go = () => {
      if (performance.now() >= seenFrom) lastShown = performance.now();
      turn('out');
    };
    const hint = lifterOf({ sign, place }, go);
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (performance.now() - lastShown <= COMES.delay) turn('next');
      else if (isReduced) wait = setTimeout(() => turn('rested'), COMES.delay);
      else turn('rested', COMES.delay);
    };
    const focus = () => {
      if (sign.current?.querySelector(':focus-visible')) turn('focus');
    };
    sign.current?.addEventListener('pointerenter', enter, { signal });
    sign.current?.addEventListener('focusin', focus, { signal });
    for (const end of ['pointerleave', 'pointerdown', 'focusout'] as const)
      sign.current?.addEventListener(end, go, { signal });
    document.addEventListener('keydown', ({ key }) => key === 'Escape' && turn('out'), { signal });
    return () => {
      clearTimeout(wait);
      hint.lower();
      listening.abort();
    };
  }, [sign, place, isReduced]);
  return stand;
};

const Hint = ({ text, move, children }: TipProps) => {
  const sign = useRef<HTMLSpanElement>(null);
  const place = useRef<HTMLSpanElement>(null);
  const stand = useStand({ sign, place });
  return (
    <span ref={sign} className="relative flex shrink-0">
      {children}
      <span
        ref={place}
        hidden
        aria-hidden={stand === 'out'}
        className="pointer-events-none absolute inset-x-0 top-full z-10 mt-10 flex justify-center"
      >
        <Bubble text={text} move={move} style={LOOKS[stand]} />
      </span>
    </span>
  );
};
/** The name of a sign, after 0.4 seconds. The next sign beside it answers at once. */
export const Tip = (props: TipProps) => (props.children ? <Hint {...props} /> : <Bubble {...props} />);
