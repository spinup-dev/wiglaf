import { transition } from '@app/tokens';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { ofMotion, useDriven } from './motion.ts';

export type DialogProps = {
  title: string;
  isOpen?: boolean;
  withBackdrop?: boolean;
  children: ReactNode;
  actions: ReactNode;
  onClose: () => void;
  className?: string;
};

const DIM_IN = ofMotion(transition('dialog', 'dim', 'opacity', 0));
const DIM_OUT_CHANGE = transition('dialog', 'dim', 'opacity', 1);
const DIM_OUT = ofMotion(DIM_OUT_CHANGE, DIM_OUT_CHANGE.delay);
const WIN_OPACITY_IN = ofMotion(transition('dialog', 'window', 'opacity', 0));
const WIN_SCALE_IN = ofMotion(transition('dialog', 'window', 'scale', 0));
const WIN_OUT_CHANGE = transition('dialog', 'window', 'opacity', 1);
const WIN_OUT = ofMotion(WIN_OUT_CHANGE, WIN_OUT_CHANGE.delay);
const WIN_FROM_SCALE = Number(transition('dialog', 'window', 'scale', 0).from);
const STILL = { duration: 0 } as const;

const DialogBox = ({
  title,
  titleId,
  children,
  actions,
  className,
  boxRef,
}: {
  title: string;
  titleId: string;
  children: ReactNode;
  actions: ReactNode;
  className: string;
  boxRef: React.RefObject<HTMLDivElement | null>;
}) => (
  <div
    ref={boxRef}
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
    data-part="dialog"
    className={`relative flex w-440 shrink-0 flex-col gap-8 overflow-hidden rounded-panel border border-line bg-panel p-20 text-ink shadow-lift ${className}`.trim()}
  >
    <h2 id={titleId} className="m-0 text-h3 leading-120 text-ink">
      {title}
    </h2>
    {children}
    <div className="relative flex shrink-0 justify-end gap-8 pt-10">{actions}</div>
  </div>
);

const DialogBackdrop = ({
  isOpen,
  onExited,
  onClose,
  children,
}: {
  isOpen: boolean;
  onExited: () => void;
  onClose: () => void;
  children: ReactNode;
}) => {
  const dimOpacity = useDriven(isOpen ? 1 : 0, isOpen ? DIM_IN : DIM_OUT, 0, isOpen ? undefined : onExited);
  const winOpacity = useDriven(isOpen ? 1 : 0, isOpen ? WIN_OPACITY_IN : WIN_OUT, 0);
  const winScale = useDriven(1, isOpen ? WIN_SCALE_IN : STILL, WIN_FROM_SCALE);

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <motion.div
        data-move="dim"
        aria-hidden
        onClick={onClose}
        style={{ opacity: dimOpacity }}
        className="absolute inset-0 bg-scrim"
      />
      <motion.div
        data-move="window"
        style={{ opacity: winOpacity, scale: winScale }}
        className="relative flex shrink-0"
      >
        {children}
      </motion.div>
    </div>
  );
};

/** A small window for one thing. Never for your yes to an act. */
export const Dialog = ({
  title,
  isOpen = true,
  withBackdrop = false,
  children,
  actions,
  onClose,
  className = '',
}: DialogProps) => {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [isMounted, setIsMounted] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setIsMounted(true);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const safe = boxRef.current?.querySelector<HTMLElement>('[data-safe], button');
    safe?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!withBackdrop) {
    return isOpen ? (
      <DialogBox title={title} titleId={titleId} actions={actions} className={className} boxRef={boxRef}>
        {children}
      </DialogBox>
    ) : null;
  }

  if (!isMounted && !isOpen) return null;

  return (
    <DialogBackdrop isOpen={isOpen} onExited={() => setIsMounted(false)} onClose={onClose}>
      <DialogBox title={title} titleId={titleId} actions={actions} className={className} boxRef={boxRef}>
        {children}
      </DialogBox>
    </DialogBackdrop>
  );
};
