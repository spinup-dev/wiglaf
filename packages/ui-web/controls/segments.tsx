import { transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import { type KeyboardEvent, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { FOCUS, PRESS } from './focus.ts';
import { ofMotion, orInstant } from './motion.ts';

export type SegmentItem<T extends string = string> = { id: T; label: string };
export type SegmentsProps<T extends string = string> = {
  items: readonly SegmentItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  /** What the views are of. A screen reader says it. */
  label: string;
  isDisabled?: boolean;
  /** All of one width, over the whole bar. */
  isEqual?: boolean;
};
type Mark = { x: number; width: number };

const TRAVEL = transition('choose', 'mark', 'x');
const MOVE = ofMotion(TRAVEL, TRAVEL.delay);

/** Where the chosen one stands, counted from the first. It's measured again when words or fonts change its width. */
const useMark = (bar: RefObject<HTMLElement | null>, chosen: number): Mark | undefined => {
  const [mark, setMark] = useState<Mark>();
  useLayoutEffect(() => {
    const tabs = [...(bar.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
    const measure = () => {
      const [first, now] = [tabs[0], tabs[chosen]];
      if (!first || !now) return setMark(undefined);
      const [x, width] = [now.offsetLeft - first.offsetLeft, now.offsetWidth];
      return setMark((was) => (was?.x === x && was.width === width ? was : { x, width }));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    for (const tab of tabs) watcher.observe(tab);
    return () => watcher.disconnect();
  }, [bar, chosen]);
  return mark;
};
/** Where a key leads. In a language that's read from the right, the left arrow goes on. */
const stepOf = (key: string, isFromRight: boolean, at: number, count: number): number | undefined => {
  const on = isFromRight ? 'ArrowLeft' : 'ArrowRight';
  const back = isFromRight ? 'ArrowRight' : 'ArrowLeft';
  const steps: Record<string, number> = { [on]: (at + 1) % count, [back]: (at - 1 + count) % count };
  return { ...steps, Home: 0, End: count - 1 }[key];
};

/** One of a few views of the same thing. */
export const Segments = <T extends string = string>({
  items,
  value,
  onChange,
  label,
  isDisabled = false,
  isEqual = false,
}: SegmentsProps<T>) => {
  const bar = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotion();
  const mark = useMark(
    bar,
    items.findIndex((item) => item.id === value),
  );
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')];
    const at = tabs.indexOf(event.target as HTMLElement);
    const isFromRight = getComputedStyle(event.currentTarget).direction === 'rtl';
    const next = stepOf(event.key, isFromRight, at, tabs.length);
    const item = next === undefined ? undefined : items[next];
    if (next === undefined || !item) return;
    event.preventDefault();
    tabs[next]?.focus();
    onChange?.(item.id);
  };
  return (
    <div
      ref={bar}
      role="tablist"
      aria-label={label}
      data-part="segments"
      onKeyDown={walk}
      className={`relative flex h-36 shrink-0 rounded-button bg-fill p-3 ${isEqual ? 'w-full' : 'gap-2'} ${isDisabled ? 'opacity-50' : ''}`}
    >
      {mark ? (
        <motion.span
          aria-hidden
          data-move="mark"
          initial={false}
          animate={{ x: mark.x }}
          transition={orInstant(MOVE, isReduced)}
          style={{ width: mark.width }}
          className="pointer-events-none absolute inset-y-3 start-3 rounded-chip bg-chosen"
        />
      ) : null}
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.id === value}
          disabled={isDisabled}
          data-move={`seg${index}`}
          onClick={() => onChange?.(item.id)}
          className={`relative flex shrink-0 items-center justify-center whitespace-nowrap rounded-chip text-ui disabled:pointer-events-none ${PRESS} ${FOCUS} ${isEqual ? 'min-w-0 flex-1' : 'px-13'} ${item.id === value ? 'text-ink' : 'text-ink-quiet hover:text-ink'}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
