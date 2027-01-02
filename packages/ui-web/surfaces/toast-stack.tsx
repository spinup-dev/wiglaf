import { transition } from '@app/tokens';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ofMotion, useDriven } from './motion.ts';
import { Toast } from './toast.tsx';
import { followItems, type ToastEntry, type ToastSlot, withHeight } from './toast-slots.ts';

const Y_IN = ofMotion(transition('toast', 'first', 'y', 0));
const OPACITY_IN = ofMotion(transition('toast', 'first', 'opacity', 0));
const PUSH_CHANGE = transition('toast', 'first', 'y', 1);
const PUSH = ofMotion(PUSH_CHANGE, PUSH_CHANGE.delay);
const OUT_CHANGE = transition('toast', 'first', 'opacity', 1);
const OUT = ofMotion(OUT_CHANGE, OUT_CHANGE.delay);
const FROM_Y = Number(transition('toast', 'first', 'y', 0).from);

type StackedToastProps = {
  slot: ToastSlot;
  onGone: (id: string) => void;
  onHeight: (id: string, height: number) => void;
};

const StackedToast = ({ slot, onGone, onHeight }: StackedToastProps) => {
  const { id, moveName, className = '', ...toast } = slot.entry;
  const placeRef = useRef<HTMLDivElement | null>(null);
  const y = useDriven(slot.offset, slot.offset === 0 ? Y_IN : PUSH, FROM_Y);
  const opacity = useDriven(
    slot.isExiting ? 0 : 1,
    slot.isExiting ? OUT : OPACITY_IN,
    0,
    slot.isExiting ? () => onGone(id) : undefined,
  );

  useEffect(() => {
    const place = placeRef.current;
    if (!place) return undefined;
    const observer = new ResizeObserver(() => onHeight(id, place.offsetHeight));
    observer.observe(place);
    return () => observer.disconnect();
  }, [id, onHeight]);

  return (
    <motion.div
      ref={placeRef}
      data-move={moveName}
      style={{ y, opacity }}
      className="absolute bottom-0 flex w-max max-w-screen shrink-0 px-16"
    >
      <Toast {...toast} className={`pointer-events-auto max-w-420 ${className}`.trim()} />
    </motion.div>
  );
};

/** Stacks toasts from the lower edge so each new one pushes older ones up. */
export const ToastStack = ({ items, className = '' }: { items: readonly ToastEntry[]; className?: string }) => {
  const [slots, setSlots] = useState<ToastSlot[]>(() => followItems([], items));

  useEffect(() => {
    setSlots((slots) => followItems(slots, items));
  }, [items]);

  const remove = (id: string) => setSlots((slots) => slots.filter((slot) => slot.entry.id !== id));
  const [measure] = useState(() => (id: string, height: number) => setSlots((slots) => withHeight(slots, id, height)));

  return (
    <div className={`pointer-events-none relative flex shrink-0 items-end justify-center ${className}`.trim()}>
      {slots.map((slot) => (
        <StackedToast key={slot.entry.id} slot={slot} onGone={remove} onHeight={measure} />
      ))}
    </div>
  );
};
