import type { ReactNode } from 'react';
import { Icon } from '../controls/index.ts';
import { Modal, ModalBox, ModalTitle } from './modal.tsx';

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
  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose}>
      <ModalBox
        part="sheet"
        firstFocus="box"
        className={`relative flex w-420 shrink-0 flex-col gap-14 rounded-s-panel border border-line bg-composer px-20 pt-20 pb-24 text-ink ${className}`.trim()}
      >
        <div className="relative flex h-28 shrink-0 items-center">
          <ModalTitle className="m-0 min-w-0 flex-1 text-h3 leading-120 text-ink">{title}</ModalTitle>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className="relative flex shrink-0 items-center justify-center rounded-chip text-ink-quiet transition-colors time-leave ease-press hover:text-ink focus-visible:focus-ring"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </ModalBox>
    </Modal>
  );
};
