import { transition } from '@app/tokens';
import type { IconName } from '@app/tokens/web';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';
import { ofMotion, useDriven } from './motion.ts';

export type ToastProps = {
  text: string;
  icon?: IconName;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss?: () => void;
  durationMs?: number;
  className?: string;
};

const DEFAULT_DURATION_MS = 5000;
const UNDO_DURATION_MS = 8000;

/** One line that says what just happened, with Undo where there is one. */
export const Toast = ({ text, icon, undoLabel, onUndo, onDismiss, durationMs, className = '' }: ToastProps) => {
  const [isPaused, setIsPaused] = useState(false);
  const hasUndo = Boolean(undoLabel && onUndo);
  const wait = durationMs ?? (hasUndo ? UNDO_DURATION_MS : DEFAULT_DURATION_MS);

  useEffect(() => {
    if (!onDismiss || isPaused || wait <= 0) return undefined;
    const timer = window.setTimeout(onDismiss, wait);
    return () => window.clearTimeout(timer);
  }, [onDismiss, isPaused, wait]);

  const shownIcon: IconName = icon ?? (hasUndo ? 'trash' : 'check');
  const iconTone = hasUndo ? 'text-ink-quiet' : 'text-mint-text';
  const padding = hasUndo ? 'ps-14 pe-6' : 'px-14';

  return (
    <div
      role="status"
      aria-live="polite"
      data-part="toast"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`relative flex h-44 shrink-0 items-center gap-10 overflow-hidden rounded-panel border border-line bg-panel text-ink shadow-lift ${padding} ${className}`.trim()}
    >
      <span className={`flex shrink-0 ${iconTone}`}>
        <Icon name={shownIcon} size={16} />
      </span>
      <span className={`text-ui leading-140 text-ink ${hasUndo ? 'pe-18' : ''}`.trim()}>{text}</span>
      {hasUndo ? (
        <button
          type="button"
          data-part="button"
          onClick={onUndo}
          className={`relative flex h-32 shrink-0 items-center justify-center gap-7 rounded-button bg-fill-strong px-14 text-ui font-semibold text-ink transition-colors time-leave ease-press hover:bg-fill-hover active:scale-97 ${FOCUS_RING}`}
        >
          {undoLabel}
        </button>
      ) : null}
    </div>
  );
};

export type ToastEntry = ToastProps & { id: string; moveName?: string };

const Y_IN = ofMotion(transition('toast', 'first', 'y', 0));
const OPACITY_IN = ofMotion(transition('toast', 'first', 'opacity', 0));
const PUSH_CHANGE = transition('toast', 'first', 'y', 1);
const PUSH = ofMotion(PUSH_CHANGE, PUSH_CHANGE.delay);
const OUT_CHANGE = transition('toast', 'first', 'opacity', 1);
const OUT = ofMotion(OUT_CHANGE, OUT_CHANGE.delay);
const FROM_Y = Number(transition('toast', 'first', 'y', 0).from);
const STEP_Y = Number(PUSH_CHANGE.to);
const STILL = { duration: 0 } as const;

type TrackedToast = { entry: ToastEntry; isExiting: boolean; offset: number };

const ToastSlot = ({ slot, onDone }: { slot: TrackedToast; onDone: (id: string) => void }) => {
  const { id, moveName, ...rest } = slot.entry;
  const y = useDriven(slot.offset, slot.isExiting ? STILL : slot.offset === 0 ? Y_IN : PUSH, FROM_Y);
  const opacity = useDriven(
    slot.isExiting ? 0 : 1,
    slot.isExiting ? OUT : OPACITY_IN,
    0,
    slot.isExiting ? () => onDone(id) : undefined,
  );
  return (
    <motion.div
      data-move={moveName}
      style={{ y, opacity }}
      className="pointer-events-auto absolute bottom-0 flex shrink-0"
    >
      <Toast {...rest} />
    </motion.div>
  );
};

const mergeSlots = (prev: readonly TrackedToast[], items: readonly ToastEntry[]): TrackedToast[] => {
  const active = new Map(
    items.map((entry, index) => [entry.id, { entry, offset: (items.length - 1 - index) * STEP_Y }]),
  );
  const next: TrackedToast[] = [];
  for (const slot of prev) {
    const found = active.get(slot.entry.id);
    if (found) {
      next.push({ entry: found.entry, isExiting: false, offset: found.offset });
      active.delete(slot.entry.id);
    } else {
      next.push({ ...slot, isExiting: true });
    }
  }
  for (const { entry, offset } of active.values()) next.push({ entry, isExiting: false, offset });
  return next;
};

/** Stacks toasts from the lower edge so each new one pushes older ones up. */
export const ToastStack = ({ items, className = '' }: { items: readonly ToastEntry[]; className?: string }) => {
  const [slots, setSlots] = useState<TrackedToast[]>(() => mergeSlots([], items));

  useEffect(() => {
    setSlots((prev) => mergeSlots(prev, items));
  }, [items]);

  const remove = (id: string) => setSlots((prev) => prev.filter((slot) => slot.entry.id !== id));

  return (
    <div className={`pointer-events-none relative flex shrink-0 items-end justify-center ${className}`.trim()}>
      {slots.map((slot) => (
        <ToastSlot key={slot.entry.id} slot={slot} onDone={remove} />
      ))}
    </div>
  );
};
