import { transition } from '@app/tokens';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';
import { Button, Icon } from '../controls/index.ts';
import { ofMotion, orInstant } from '../controls/motion.ts';
import type { Act } from './act.ts';
import { curveOf } from './curve.ts';

export type LivePartState =
  | { kind: 'rest' }
  /** It holds its place. `label` is only for a screen reader. */
  | { kind: 'loading'; label: string }
  /** Only this part didn't come. */
  | { kind: 'failed'; label: string; again: Act }
  /** What stands in it is new, and has a tint for a second. */
  | { kind: 'changed' };

export type LivePartProps = { title?: string; state?: LivePartState; children?: ReactNode };

const COMES = transition('liveForms', 'late-real', 'opacity');
const GOES = transition('liveForms', 'late-wait', 'opacity');
const TINT_COMES = transition('liveChanges', 'tint', 'opacity');
const TINT_GOES = transition('liveChanges', 'tint', 'opacity', 1);
const BARS = ['w-150', 'w-320', 'w-260'] as const;

const Waiting = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="relative flex animate-wait flex-col gap-14">
    {BARS.map((width) => (
      <div key={width} className={`h-12 max-w-full shrink-0 rounded-full bg-fill-strong ${width}`} />
    ))}
  </div>
);
const Failed = ({ label, again }: { label: string; again: Act }) => (
  <div role="status" className="relative flex shrink-0 flex-wrap items-center gap-10 text-ink-quiet">
    <Icon name="warning" size={16} />
    <p className="min-w-0 flex-1 leading-140 wrap-anywhere text-small">{label}</p>
    <Button label={again.label} onPress={again.onPress} />
  </div>
);
/** It comes, stays for a second, and goes. The words in it stand still all the while, and after. With less motion it's simply there. */
const useTint = (box: RefObject<HTMLElement | null>): void => {
  const isAlive = !useReducedMotion();
  useLayoutEffect(() => {
    if (!isAlive || !box.current) return undefined;
    const length = TINT_GOES.delay + TINT_GOES.duration;
    const frames = [
      { offset: 0, opacity: 0, easing: curveOf(TINT_COMES) },
      { offset: TINT_COMES.duration / length, opacity: 1 },
      { offset: TINT_GOES.delay / length, opacity: 1, easing: curveOf(TINT_GOES) },
      { offset: 1, opacity: 0 },
    ];
    const tint = box.current.animate(frames, { duration: length, fill: 'both' });
    return () => tint.cancel();
  }, [box, isAlive]);
};
const Changed = ({ children }: { children: ReactNode }) => {
  const tint = useRef<HTMLDivElement>(null);
  useTint(tint);
  return (
    <div className="relative flex shrink-0 flex-col px-10 py-8 leading-140 text-row">
      <div ref={tint} aria-hidden data-move="tint" className="absolute inset-0 rounded-chip bg-mint-tint" />
      <div className="relative flex min-w-0 flex-col wrap-anywhere">{children}</div>
    </div>
  );
};

/** The waiting shapes lie over what came, and go. So nothing moves when it comes. */
const Layer = ({ isWait, children }: { isWait: boolean; children: ReactNode }) => {
  const isReduced = useReducedMotion();
  const isPresent = useIsPresent();
  return (
    <motion.div
      data-move={isWait ? 'late-wait' : 'late-real'}
      inert={!isPresent}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: orInstant(ofMotion(COMES, COMES.delay), isReduced) }}
      exit={{ opacity: 0, transition: orInstant(ofMotion(GOES, GOES.delay), isReduced) }}
      className={`flex flex-col gap-14 ${isPresent ? 'relative' : 'absolute inset-x-18 top-18'}`}
    >
      {children}
    </motion.div>
  );
};

const Body = ({ title, state, children }: Required<Pick<LivePartProps, 'state'>> & Omit<LivePartProps, 'state'>) => (
  <>
    {title ? <h2 className="shrink-0 font-semibold leading-140 wrap-anywhere text-row">{title}</h2> : null}
    {state.kind === 'failed' ? <Failed label={state.label} again={state.again} /> : null}
    {state.kind === 'changed' ? <Changed>{children}</Changed> : null}
    {state.kind === 'rest' ? children : null}
  </>
);

/** The frame of a part on a screen that formed by itself. */
export const LivePart = ({ title, state = { kind: 'rest' }, children }: LivePartProps) => (
  <section
    data-part="live-part"
    aria-busy={state.kind === 'loading'}
    className="relative flex min-w-0 shrink-0 flex-col overflow-hidden rounded-panel border border-line bg-panel p-18 text-ink shadow-rest"
  >
    <AnimatePresence initial={false}>
      {state.kind === 'loading' ? (
        <Layer key="wait" isWait>
          <Waiting label={state.label} />
        </Layer>
      ) : (
        <Layer key="real" isWait={false}>
          <Body {...(title ? { title } : {})} state={state}>
            {children}
          </Body>
        </Layer>
      )}
    </AnimatePresence>
  </section>
);
