import { type Change, transition } from '@app/tokens';
import type { IconName } from '@app/tokens/web';
import { motion, useReducedMotion } from 'motion/react';
import type { MouseEvent, ReactNode } from 'react';
import { FOCUS, PRESS } from '../controls/focus.ts';
import { Icon } from '../controls/index.ts';
import { ofMotion, orInstant } from '../controls/motion.ts';
import type { Act } from './act.ts';
import type { Layout } from './composer-field.tsx';

const ICON = { line: 18, tall: 19 } as const;
/** The cursor stays in the words while the pointer presses something beside them. */
const keepCursor = (event: MouseEvent): void => event.preventDefault();

export type SignProps = { act: Act; icon: IconName; layout: Layout; className?: string };
/** A sign without a ground, such as the plus. It can be pressed a little around itself too. */
export const Sign = ({ act, icon, layout, className = '' }: SignProps) => (
  <button
    type="button"
    aria-label={act.label}
    onMouseDown={keepCursor}
    onClick={act.onPress}
    className={`relative z-1 -m-8 flex shrink-0 rounded-button p-8 text-ink-quiet hover:bg-fill ${PRESS} ${FOCUS} ${className}`}
  >
    <Icon name={icon} size={ICON[layout]} />
  </button>
);

const ARROW_LEAVES = transition('messageGoes', 'arrow', 'opacity');
const SHRINKS = transition('messageGoes', 'arrow', 'scale');
const STOP_COMES = transition('messageGoes', 'stop', 'opacity');
const GROWS = transition('messageGoes', 'stop', 'scale');
/** The answer has ended, and the way back begins. */
const STOP_LEAVES = transition('answerComes', 'stop', 'opacity', 1);
const ENDED = STOP_LEAVES.delay;
/** It fades at its full size. Only when nobody sees it does it become small again, for the next time. */
const SMALL_AGAIN = { ...STOP_LEAVES, delay: ENDED + STOP_LEAVES.duration, duration: 0 };
const ARROW_COMES = transition('answerComes', 'arrow', 'opacity', 1);
const GROWS_BACK = transition('answerComes', 'arrow', 'scale', 1);
const SMALL = Number(SHRINKS.to);

type TurnProps = {
  move: 'arrow' | 'stop';
  isShown: boolean;
  times: { opacity: Change; scale: Change; since: number };
  children: ReactNode;
};
const Turn = ({ move, isShown, times, children }: TurnProps) => {
  const isReduced = useReducedMotion();
  return (
    <motion.span
      data-move={move}
      initial={false}
      animate={{ opacity: isShown ? 1 : 0, scale: isShown ? 1 : SMALL }}
      transition={{
        opacity: orInstant(ofMotion(times.opacity, times.since), isReduced),
        scale: orInstant(ofMotion(times.scale, times.since), isReduced),
      }}
      className="absolute inset-0 flex items-center justify-center"
    >
      {children}
    </motion.span>
  );
};

const ROUND = `relative flex shrink-0 items-center justify-center rounded-button ${PRESS} ${FOCUS}`;
const SIDE = { line: 'size-34', tall: 'size-36' };

export type SendProps = { send: Act; stop: Act | undefined; layout: Layout; className?: string };
/** The arrow. While Wiglaf answers it becomes the sign that stops it. */
export const Send = ({ send, stop, layout, className = '' }: SendProps) => {
  const isStop = stop !== undefined;
  return (
    <button
      type="button"
      data-move="send"
      aria-label={(stop ?? send).label}
      onMouseDown={keepCursor}
      // The second press of a double click on the arrow must not stop what the first has begun.
      onClick={(event) => (isStop && event.detail > 1 ? undefined : (stop ?? send).onPress())}
      className={`${ROUND} ${SIDE[layout]} ${isStop ? 'bg-fill-strong hover:bg-fill-hover' : 'bg-ink hover:bg-ink-soft'} ${className}`}
    >
      <Turn
        move="arrow"
        isShown={!isStop}
        times={
          isStop
            ? { opacity: ARROW_LEAVES, scale: SHRINKS, since: 0 }
            : { opacity: ARROW_COMES, scale: GROWS_BACK, since: ENDED }
        }
      >
        <span className="flex text-on-ink">
          <Icon name="arrow-up" size={ICON[layout]} />
        </span>
      </Turn>
      <Turn
        move="stop"
        isShown={isStop}
        times={
          isStop
            ? { opacity: STOP_COMES, scale: GROWS, since: 0 }
            : { opacity: STOP_LEAVES, scale: SMALL_AGAIN, since: ENDED }
        }
      >
        <span className="size-14 rounded-mark bg-ink" />
      </Turn>
    </button>
  );
};

/** The same sign by itself, beside the arrow: somebody writes while Wiglaf still answers, and can do both. */
export const Stop = ({ act, layout, className = '' }: { act: Act; layout: Layout; className?: string }) => (
  <button
    type="button"
    aria-label={act.label}
    onMouseDown={keepCursor}
    onClick={act.onPress}
    className={`${ROUND} ${SIDE[layout]} bg-fill-strong hover:bg-fill-hover ${className}`}
  >
    <span className="size-14 rounded-mark bg-ink" />
  </button>
);
