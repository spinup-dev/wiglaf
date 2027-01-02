import type { IconName } from '@app/tokens/web';
import { motion } from 'motion/react';
import { type FocusEvent, useState } from 'react';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';
import { useSwipeDown, useTimeOnShow } from './toast-hold.ts';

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
  const [isPointed, setIsPointed] = useState(false);
  const [isReached, setIsReached] = useState(false);
  const { y, isSwiped, handlers } = useSwipeDown(onDismiss);
  const hasUndo = Boolean(undoLabel && onUndo);
  const wait = durationMs ?? (hasUndo ? UNDO_DURATION_MS : DEFAULT_DURATION_MS);

  useTimeOnShow(wait, isPointed || isReached || isSwiped, onDismiss);

  const shownIcon: IconName = icon ?? (hasUndo ? 'trash' : 'check');
  const iconTone = hasUndo ? 'text-ink-quiet' : 'text-mint-text';
  const padding = hasUndo ? 'ps-14 pe-6' : 'px-14';

  return (
    <motion.div
      role="status"
      aria-live="polite"
      data-part="toast"
      style={{ y }}
      {...handlers}
      onPointerEnter={() => setIsPointed(true)}
      onPointerLeave={() => setIsPointed(false)}
      // Only the keyboard's focus. A pressed Undo keeps the focus too, and would keep the toast.
      onFocus={(event: FocusEvent) => setIsReached(event.target.matches(':focus-visible'))}
      onBlur={() => setIsReached(false)}
      className={`relative flex min-h-44 touch-pan-x select-none shrink-0 items-center gap-10 overflow-hidden rounded-panel border border-line bg-panel text-ink shadow-lift ${padding} ${className}`.trim()}
    >
      <span className={`flex shrink-0 ${iconTone}`}>
        <Icon name={shownIcon} size={16} />
      </span>
      <span className={`min-w-0 py-10 text-ui leading-140 wrap-anywhere text-ink ${hasUndo ? 'pe-18' : ''}`.trim()}>
        {text}
      </span>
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
    </motion.div>
  );
};
