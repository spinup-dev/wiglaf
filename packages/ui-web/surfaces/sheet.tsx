import { type ReactNode, useEffect } from 'react';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';

export type SheetProps = {
  title: string;
  isOpen?: boolean;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
};

/** Comes over the page from the side on the web. */
export const Sheet = ({ title, isOpen = true, closeLabel, onClose, children, className = '' }: SheetProps) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-part="sheet"
      className={`relative flex w-420 shrink-0 flex-col gap-14 rounded-s-panel border border-line bg-composer px-20 pt-20 pb-24 text-ink ${className}`.trim()}
    >
      <div className="relative flex h-28 shrink-0 items-center">
        <h2 className="m-0 min-w-0 flex-1 text-h3 leading-120 text-ink">{title}</h2>
        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className={`relative flex shrink-0 items-center justify-center rounded-chip text-ink-quiet transition-colors time-leave ease-press hover:text-ink ${FOCUS_RING}`}
        >
          <Icon name="x" size={18} />
        </button>
      </div>
      {children}
    </div>
  );
};
