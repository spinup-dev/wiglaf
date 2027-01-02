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
type Mark = { views: string; x: number; width: number };

const isFromRight = (el: Element): boolean => getComputedStyle(el).direction === 'rtl';
const TRAVEL = transition('choose', 'mark', 'x');
const MOVE = ofMotion(TRAVEL, TRAVEL.delay);

/** A browser lays out in 64ths of a pixel, and says them with three decimals. */
const PARTS = 64;
/** Its whole width, also while a press makes it smaller. */
const widthOf = (tab: HTMLElement): number =>
  Math.round(Number.parseFloat(getComputedStyle(tab).width) * PARTS) / PARTS;
const wayTo = (tabs: readonly HTMLElement[], chosen: number, bar: HTMLElement): number => {
  const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
  const way = tabs.slice(0, chosen).reduce((sum, tab) => sum + widthOf(tab) + gap, 0);
  return isFromRight(bar) ? -way : way;
};
/** Where the chosen one stands, counted from the first, on the side that the language is read from. It's measured again when words or fonts change its width, and when other views take their place. */
const useMark = (bar: RefObject<HTMLElement | null>, chosen: number, views: string): Mark | undefined => {
  const [mark, setMark] = useState<Mark>();
  useLayoutEffect(() => {
    const tabs = [...(bar.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
    const measure = () => {
      const now = tabs[chosen];
      if (!bar.current || !now) return setMark(undefined);
      const [x, width] = [wayTo(tabs, chosen, bar.current), widthOf(now)];
      const isSame = (was: Mark | undefined) => was?.views === views && was.x === x && was.width === width;
      return setMark((was) => (isSame(was) ? was : { views, x, width }));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    for (const tab of tabs) watcher.observe(tab);
    return () => watcher.disconnect();
  }, [bar, chosen, views]);
  // The mark of other views doesn't travel to these. It's simply there.
  return mark?.views === views ? mark : undefined;
};
/** Where a key leads. In a language that's read from the right, the left arrow goes on. */
const stepOf = (key: string, isRtl: boolean, at: number, count: number): number | undefined => {
  const on = isRtl ? 'ArrowLeft' : 'ArrowRight';
  const back = isRtl ? 'ArrowRight' : 'ArrowLeft';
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
    JSON.stringify(items.map((item) => item.id)),
  );
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')];
    const at = tabs.indexOf(event.target as HTMLElement);
    const next = stepOf(event.key, isFromRight(event.currentTarget), at, tabs.length);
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
