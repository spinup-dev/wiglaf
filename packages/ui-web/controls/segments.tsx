import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import { FOCUS, PRESS } from './focus.ts';

export type SegmentItem<T extends string = string> = { id: T; label: string };

export type SegmentsProps<T extends string = string> = {
  items: readonly SegmentItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  label?: string;
  isDisabled?: boolean;
  /** Equal-width tabs filling a full-width bar. */
  isEqual?: boolean;
  /** Adds data-move names ("mark", "seg0", "seg1", ...) for motion verification. */
  isTracked?: boolean;
};

const arrowStep = (key: string, isRtl: boolean): number => {
  if (key === 'ArrowRight') return isRtl ? -1 : 1;
  if (key === 'ArrowLeft') return isRtl ? 1 : -1;
  return 0;
};

/** One of a few views of the same thing. */
export const Segments = <T extends string = string>({
  items,
  value,
  onChange,
  label,
  isDisabled = false,
  isEqual = false,
  isTracked = false,
}: SegmentsProps<T>) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [mark, setMark] = useState<{ x: number; width: number }>({ x: 0, width: 0 });
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );

  useLayoutEffect(() => {
    const first = refs.current[0];
    const active = refs.current[activeIndex];
    if (!first || !active) return;
    setMark({ x: active.offsetLeft - first.offsetLeft, width: active.offsetWidth });
  }, [activeIndex, items, isEqual]);

  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled || items.length < 2) return;
    const step = arrowStep(event.key, getComputedStyle(event.currentTarget).direction === 'rtl');
    if (!step) return;
    event.preventDefault();
    const next = (index + step + items.length) % items.length;
    refs.current[next]?.focus();
    const item = items[next];
    if (item) onChange?.(item.id);
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-disabled={isDisabled || undefined}
      data-part="segments"
      className={`relative flex shrink-0 h-36 p-3 rounded-button bg-fill ${isEqual ? 'w-full' : 'gap-2'} ${
        isDisabled ? 'opacity-50' : ''
      }`}
    >
      {mark.width > 0 ? (
        <span
          aria-hidden
          data-move={isTracked ? 'mark' : undefined}
          style={{ width: mark.width, transform: `translateX(${mark.x}px)` }}
          className="pointer-events-none absolute top-3 bottom-3 start-3 rounded-chip bg-chosen transition-transform time-page ease-arrive"
        />
      ) : null}
      {items.map((item, index) => {
        const isSelected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            disabled={isDisabled}
            data-move={isTracked ? `seg${index}` : undefined}
            onClick={() => onChange?.(item.id)}
            onKeyDown={onKeyDown(index)}
            className={`relative z-1 flex shrink-0 items-center justify-center rounded-chip text-ui font-medium transition-colors time-press ease-press active:scale-97 focus-visible:focus-ring disabled:pointer-events-none ${
              isEqual ? 'flex-1 min-w-0' : 'px-13'
            } ${isSelected ? 'text-ink' : 'text-ink-quiet hover:text-ink'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
