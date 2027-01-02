import type { IconName } from '@app/tokens/web';
import { type CSSProperties, type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icon.tsx';

export type MenuItem = {
  label: string;
  icon: IconName;
  bad?: boolean;
  onPress?: () => void;
};

export type MenuProps = {
  items: readonly MenuItem[];
  isOpen?: boolean;
  onClose?: () => void;
  label?: string;
  /** Fixes which row is shown as under the pointer, for a drawn state. */
  highlightedIndex?: number;
  /** Adds data-move="menu" and data-move="over" for motion checks. */
  isTracked?: boolean;
  className?: string;
};

const panelStyle = (isOpen: boolean, wasOpened: boolean): CSSProperties => ({
  transformOrigin: '100% 0%',
  transform: isOpen || wasOpened ? 'scale(1)' : 'scale(0.94)',
  opacity: isOpen ? 1 : 0,
  transitionProperty: isOpen ? 'transform, opacity' : 'opacity',
  transitionDuration: isOpen ? 'var(--time-press), var(--time-leave)' : 'var(--time-leave)',
  transitionTimingFunction: isOpen ? 'var(--ease-arrive), var(--ease-press)' : 'var(--ease-leave)',
});

/** What "..." opens. */
export const Menu = ({
  items,
  isOpen = true,
  onClose,
  label,
  highlightedIndex,
  isTracked = false,
  className = '',
}: MenuProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [over, setOver] = useState<{ index: number; top: number; height: number } | null>(null);
  const [wasOpened, setWasOpened] = useState(isOpen);

  useEffect(() => {
    if (isOpen) setWasOpened(true);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !onClose) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const placeOf = (index: number): { index: number; top: number; height: number } | null => {
    const first = itemRefs.current[0];
    const current = itemRefs.current[index];
    if (!first || !current) return null;
    return { index, top: current.offsetTop - first.offsetTop, height: current.offsetHeight };
  };
  const highlight = (index: number) => {
    const found = placeOf(index);
    if (found) setOver(found);
  };
  useLayoutEffect(() => {
    if (highlightedIndex === undefined) return;
    const found = placeOf(highlightedIndex);
    if (found) setOver(found);
  }, [highlightedIndex, items]);
  const shownOver = over;

  const onItemKey = (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + items.length) % items.length;
    itemRefs.current[next]?.focus();
    highlight(next);
  };

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={label}
      aria-hidden={!isOpen || undefined}
      data-part="panel"
      data-move={isTracked ? 'menu' : undefined}
      style={isTracked ? panelStyle(isOpen, wasOpened) : undefined}
      onPointerLeave={() => {
        if (highlightedIndex === undefined) setOver(null);
      }}
      className={`relative flex shrink-0 flex-col bg-panel border border-line rounded-panel shadow-lift overflow-hidden w-210 p-6 gap-1 ${
        isOpen ? '' : 'pointer-events-none'
      } ${className}`}
    >
      <span
        aria-hidden
        data-move={isTracked ? 'over' : undefined}
        style={{
          transform: `translateY(${shownOver?.top ?? 0}px)`,
          height: shownOver?.height ?? undefined,
          transitionProperty: 'opacity',
          transitionDuration: 'var(--time-tap)',
          transitionTimingFunction: 'var(--ease-press)',
        }}
        className={`pointer-events-none absolute top-6 start-6 end-6 h-36 rounded-chip bg-fill-strong ${
          shownOver ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {items.map((item, index) => (
        <button
          key={item.label}
          ref={(el) => {
            itemRefs.current[index] = el;
          }}
          type="button"
          role="menuitem"
          tabIndex={isOpen ? 0 : -1}
          data-move={isTracked ? `item-${index}` : undefined}
          onPointerEnter={() => {
            if (highlightedIndex === undefined) highlight(index);
          }}
          onFocus={() => {
            if (highlightedIndex === undefined) highlight(index);
          }}
          onKeyDown={onItemKey(index)}
          onClick={() => {
            item.onPress?.();
            onClose?.();
          }}
          className={`relative z-1 flex shrink-0 h-36 items-center gap-11 px-10 rounded-chip bg-transparent text-ui font-medium text-start focus-visible:focus-ring ${
            item.bad ? 'text-bad' : 'text-ink'
          }`}
        >
          <span className={`flex shrink-0 ${item.bad ? 'text-bad' : 'text-ink-quiet'}`}>
            <Icon name={item.icon} size={17} />
          </span>
          <span className="min-w-0 leading-140 flex-1 truncate">{item.label}</span>
        </button>
      ))}
    </div>
  );
};
