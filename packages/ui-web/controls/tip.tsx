import { transition } from '@app/tokens';
import { type CSSProperties, type ReactNode, useId, useRef, useState } from 'react';

export type TipProps = {
  text: string;
  /** Controlled open state, or omit to show on hover/focus of children. */
  isOpen?: boolean;
  /** Adds data-move for motion checks. */
  move?: string;
  children?: ReactNode;
};

const OPEN_OPACITY = transition('tip', 'tip0', 'opacity', 0);
const CLOSE_OPACITY = transition('tip', 'tip0', 'opacity', 1);
const NEXT_OPACITY = transition('tip', 'tip1', 'opacity', 0);
const WAIT_MS = OPEN_OPACITY.delay;
const HANDOFF_MS = Math.max(0, NEXT_OPACITY.delay - CLOSE_OPACITY.delay);
const WARM_WINDOW = WAIT_MS;

let warmUntil = -1;

type TipState = { open: boolean; warm: boolean; instant: boolean };

const delayOf = ({ open, warm, instant }: TipState): string => {
  if (!open || instant) return '0ms';
  return warm ? `${HANDOFF_MS}ms` : `${WAIT_MS}ms`;
};

const bubbleStyle = (state: TipState, isShown: boolean): CSSProperties => ({
  opacity: isShown ? 1 : 0,
  transitionProperty: isShown && !state.warm ? 'opacity, translate' : 'opacity',
  transitionDuration: isShown
    ? state.warm
      ? 'var(--time-tap)'
      : 'var(--time-leave), var(--time-swap)'
    : 'var(--time-leave)',
  transitionTimingFunction: isShown && !state.warm ? 'var(--ease-press), var(--ease-arrive)' : 'var(--ease-press)',
  transitionDelay: delayOf({ ...state, open: isShown }),
});

/** The name of a sign, after 0.4 seconds. The next sign beside it answers at once. */
export const Tip = ({ text, isOpen: controlled, move, children }: TipProps) => {
  const id = useId();
  const [state, setState] = useState<TipState>({ open: false, warm: false, instant: false });
  const enteredAt = useRef<number | null>(null);

  if (!children) {
    return (
      <span
        id={id}
        role="tooltip"
        data-part="tip"
        data-move={move}
        className="relative flex shrink-0 py-6 px-10 rounded-chip bg-ink text-on-ink text-small font-medium whitespace-nowrap"
      >
        {text}
      </span>
    );
  }

  const isShown = controlled ?? state.open;
  const open = (instant: boolean) => {
    const now = performance.now();
    const warm = instant || now <= warmUntil;
    enteredAt.current = now;
    setState({ open: true, warm, instant });
  };
  const close = () => {
    const now = performance.now();
    const waited = enteredAt.current !== null && now - enteredAt.current >= (state.warm ? HANDOFF_MS : WAIT_MS);
    if (state.open && (state.instant || waited)) warmUntil = now + WARM_WINDOW;
    enteredAt.current = null;
    setState((prev) => ({ ...prev, open: false }));
  };

  return (
    <fieldset
      className="relative inline-flex shrink-0 border-0 p-0 m-0"
      onPointerEnter={() => open(false)}
      onPointerLeave={close}
      onFocusCapture={() => open(true)}
      onBlurCapture={close}
    >
      {children}
      <span className="pointer-events-none absolute top-full mt-10 start-1/2 -translate-x-1/2">
        <span
          id={id}
          role="tooltip"
          aria-hidden={!isShown || undefined}
          data-part="tip"
          data-move={move}
          style={bubbleStyle(state, isShown)}
          className={`relative flex shrink-0 py-6 px-10 rounded-chip bg-ink text-on-ink text-small font-medium whitespace-nowrap ${
            isShown || state.warm ? 'translate-y-0' : '-translate-y-3'
          }`}
        >
          {text}
        </span>
      </span>
    </fieldset>
  );
};
