import type { IconName } from '@app/tokens/web';
import { type FocusEvent, type PointerEvent, useRef, useState } from 'react';
import { Floating, LINE } from './floating.tsx';
import { useFloating, walkLines } from './floating-keys.ts';
import { FOCUS } from './focus.ts';
import { Icon } from './icon.tsx';

export type MenuItem = {
  label: string;
  icon: IconName;
  bad?: boolean;
  onPress?: () => void;
};
export type MenuProps = {
  items: readonly MenuItem[];
  /** What the menu is for. A screen reader says it. */
  label: string;
  isOpen?: boolean;
  onClose?: () => void;
  /** Where it stands and how wide it is, from the box that holds it and its button: 'absolute end-0 top-full mt-6 w-210'. The button comes before it. Without a place it lies in the page. */
  className?: string;
  move?: string;
};
type Place = { top: number; isSeen: boolean };

/** What "..." opens. All its lines are there at once. */
export const Menu = ({ items, label, isOpen = true, onClose, className = 'w-210', move }: MenuProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<Place>({ top: 0, isSeen: false });
  useFloating(box, { isOpen, onClose, isNews: true });
  const stand = ({ currentTarget }: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const first = box.current?.querySelector('button')?.offsetTop ?? 0;
    setOver({ top: currentTarget.offsetTop - first, isSeen: true });
  };
  const leave = () => setOver((was) => ({ ...was, isSeen: false }));
  return (
    <Floating
      ref={box}
      isOpen={isOpen}
      role="menu"
      aria-label={label}
      move={move}
      onPointerLeave={leave}
      onBlur={leave}
      onKeyDown={walkLines}
      place={className}
      className="origin-top-right rtl:origin-top-left data-up:origin-bottom-right rtl:data-up:origin-bottom-left"
    >
      <span
        aria-hidden
        data-move={move ? 'over' : undefined}
        style={{ translate: `0 ${over.top}px` }}
        className={`pointer-events-none absolute inset-x-6 top-6 h-36 rounded-chip bg-fill-strong transition-opacity time-tap ease-press ${over.isSeen ? 'opacity-100' : 'opacity-0'}`}
      />
      {items.map((item, index) => (
        <button
          key={`${item.label}-${index}`}
          type="button"
          role="menuitem"
          data-move={move ? `line${index}` : undefined}
          onPointerEnter={stand}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) stand(event);
          }}
          onClick={() => {
            item.onPress?.();
            onClose?.();
          }}
          className={`${LINE} ${FOCUS} ${item.bad ? 'text-bad' : 'text-ink'}`}
        >
          <span className={`flex shrink-0 ${item.bad ? '' : 'text-ink-quiet'}`}>
            <Icon name={item.icon} size={17} />
          </span>
          <span className="min-w-0 flex-1 truncate leading-140">{item.label}</span>
        </button>
      ))}
    </Floating>
  );
};
