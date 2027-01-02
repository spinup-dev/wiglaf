import { transition } from '@app/tokens';
import type { ToastProps } from './toast.tsx';

export type ToastEntry = ToastProps & { id: string; moveName?: string };

/** One toast on the stack. `place` counts from the oldest, `offset` is how far up it stands. */
export type ToastSlot = { entry: ToastEntry; place: number; height: number; offset: number; isExiting: boolean };

const LINE = 44;
/** As drawn: a second toast pushes the first up by its own height and the gap between them. */
const GAP = -Number(transition('toast', 'first', 'y', 1).to) - LINE;

/** One that goes stays where it stands. */
const placed = (slots: readonly ToastSlot[]): ToastSlot[] =>
  slots.map((slot) => {
    if (slot.isExiting) return slot;
    const newer = slots.filter((other) => !other.isExiting && other.place > slot.place);
    return { ...slot, offset: newer.reduce((up, other) => up - other.height - GAP, 0) };
  });

export const followItems = (slots: readonly ToastSlot[], items: readonly ToastEntry[]): ToastSlot[] => {
  const coming = new Map(items.map((entry, place) => [entry.id, { entry, place, isExiting: false }]));
  const kept = slots.map((slot) => {
    const found = coming.get(slot.entry.id);
    coming.delete(slot.entry.id);
    return found ? { ...slot, ...found } : { ...slot, isExiting: true };
  });
  return placed([...kept, ...[...coming.values()].map((one) => ({ ...one, height: LINE, offset: 0 }))]);
};

export const withHeight = (slots: ToastSlot[], id: string, height: number): ToastSlot[] =>
  slots.some((slot) => slot.entry.id === id && slot.height !== height)
    ? placed(slots.map((slot) => (slot.entry.id === id ? { ...slot, height } : slot)))
    : slots;
