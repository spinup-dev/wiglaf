import { Dialog as Base } from '@base-ui/react/dialog';
import { type ReactNode, useEffect, useRef } from 'react';

/** What a caller marks as safe may be the button itself, or a box around one of the kit's. */
const SAFE = ':is([data-safe], [data-safe] *):is(button, a[href], input):not(:disabled)';

export type ModalProps = {
  isOpen: boolean;
  /** Nothing behind it can be pressed, and the page doesn't scroll. Without it only the keyboard stays in. */
  isPageHeld?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** A press beside the box would leave the focus nowhere, and the next Tab would go to the page behind. */
const keepFocus = (event: MouseEvent): void => {
  if (event.target instanceof Element && !event.target.closest('[role="dialog"]')) event.preventDefault();
};

/**
 * Keeps the keyboard in what stands over the page, and gives it back when that closes.
 * It stands where it's written, not at the end of the page, so the caller places it.
 */
export const Modal = ({ isOpen, isPageHeld = true, onClose, children }: ModalProps) => {
  const placeRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const place = placeRef.current;
    place?.addEventListener('mousedown', keepFocus);
    return () => place?.removeEventListener('mousedown', keepFocus);
  }, []);
  return (
    <Base.Root
      open={isOpen}
      modal={isPageHeld || 'trap-focus'}
      onOpenChange={(opens) => (opens ? undefined : onClose())}
      disablePointerDismissal
    >
      <div ref={placeRef} className="contents">
        <Base.Portal container={placeRef} keepMounted className="contents">
          {children}
        </Base.Portal>
      </div>
    </Base.Root>
  );
};

export type ModalBoxProps = {
  part: string;
  /** What has the keyboard first when nothing is marked as safe. */
  firstFocus: 'control' | 'box';
  className: string;
  children: ReactNode;
};

/** The box itself. Its name is the ModalTitle in it. */
export const ModalBox = ({ part, firstFocus, className, children }: ModalBoxProps) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const first = () =>
    boxRef.current?.querySelector<HTMLElement>(SAFE) ?? (firstFocus === 'box' ? boxRef.current : true);
  return (
    <Base.Popup
      ref={boxRef}
      aria-modal="true"
      data-part={part}
      initialFocus={first}
      // Whoever holds the box takes it away when its movement is over.
      hidden={false}
      className={`outline-none ${className}`}
    >
      {children}
    </Base.Popup>
  );
};

export const ModalTitle = Base.Title;
