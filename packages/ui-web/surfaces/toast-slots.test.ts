import { describe, expect, it } from 'vitest';
import { followItems, type ToastEntry, withHeight } from './toast-slots.ts';

const toast = (id: string): ToastEntry => ({ id, text: id });
const offsets = (slots: ReturnType<typeof followItems>) =>
  Object.fromEntries(slots.map((slot) => [slot.entry.id, slot.offset]));

describe('the places of a stack of toasts', () => {
  it('puts the newest lowest, and each older one a line and a gap above it', () => {
    expect(offsets(followItems([], [toast('a'), toast('b'), toast('c')]))).toEqual({ a: -120, b: -60, c: 0 });
  });

  it('makes room for a tall one', () => {
    const slots = withHeight(followItems([], [toast('a'), toast('b')]), 'b', 84);
    expect(offsets(slots)).toEqual({ a: -100, b: 0 });
  });

  it('leaves one that goes where it stands, and brings the others down', () => {
    const before = followItems([], [toast('a'), toast('b'), toast('c')]);
    const after = followItems(before, [toast('a'), toast('c')]);
    expect(offsets(after)).toEqual({ a: -60, b: -60, c: 0 });
    expect(after.filter((slot) => slot.isExiting).map((slot) => slot.entry.id)).toEqual(['b']);
  });

  it('changes nothing when the height is the same', () => {
    const slots = followItems([], [toast('a')]);
    expect(withHeight(slots, 'a', 44)).toBe(slots);
  });
});
