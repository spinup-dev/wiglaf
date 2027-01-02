import { transition } from '@app/tokens';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { type ComponentProps, useLayoutEffect, useRef } from 'react';
import { ofMotion, orInstant } from './motion.ts';
import { RISES, rise } from './rise.ts';

const GROWS = transition('menu', 'menu', 'scale');
const SHOWS = transition('menu', 'menu', 'opacity', 0);
const GOES = transition('menu', 'menu', 'opacity', 1);
const COMING = { scale: ofMotion(GROWS, GROWS.delay), opacity: ofMotion(SHOWS, SHOWS.delay) };
const GOING = ofMotion(GOES, GOES.delay);

type PanelProps = Omit<ComponentProps<typeof motion.div>, 'initial' | 'animate' | 'exit' | 'transition'> & {
  move?: string | undefined;
  /** Where it stands and how wide it is, from the box that also holds what opens it. */
  place: string;
};
const Panel = ({ move, place, className, ...rest }: PanelProps) => {
  const spot = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotion();
  const isPresent = useIsPresent();
  useLayoutEffect(() => {
    const panel = spot.current?.firstElementChild;
    if (!spot.current || !(panel instanceof HTMLElement)) return undefined;
    return rise(panel, { place: spot.current, isAsWide: true });
  }, []);
  return (
    <div ref={spot} className={`shrink-0 ${place}`}>
      <motion.div
        {...rest}
        data-part="panel"
        data-move={move}
        // While it goes it's only a picture: a second press can't choose twice.
        inert={!isPresent}
        initial={{ opacity: Number(SHOWS.from), scale: Number(GROWS.from) }}
        animate={{ opacity: Number(SHOWS.to), scale: Number(GROWS.to) }}
        exit={{ opacity: Number(GOES.to), transition: orInstant(GOING, isReduced) }}
        transition={orInstant(COMING, isReduced)}
        className={`relative flex w-full flex-col gap-1 overflow-hidden overscroll-contain rounded-panel border border-line bg-panel p-6 shadow-lift ${RISES} ${className ?? ''}`}
      />
    </div>
  );
};

/** A small window that grows from a corner of what opened it, and goes without moving. It lies over everything. */
export const Floating = ({ isOpen, ...panel }: PanelProps & { isOpen: boolean }) => (
  <AnimatePresence initial={false}>{isOpen ? <Panel key="panel" {...panel} /> : null}</AnimatePresence>
);

/** One line of it. It reaches over the gap below, so the pointer is always on one of them. */
export const LINE =
  'relative flex h-36 shrink-0 items-center gap-11 rounded-chip px-10 text-start text-ui after:absolute after:inset-x-0 after:top-full after:h-1';
