import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { Floating, LINE } from './floating.tsx';
import { useFloating, walkLines } from './floating-keys.ts';
import { FOCUS } from './focus.ts';
import { Icon } from './icon.tsx';

export type PickerItem<T extends string = string> = { id: T; label: string };
export type PickerProps<T extends string = string> = {
  /** A screen reader says it, and then what's picked. */
  label: string;
  items: readonly PickerItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  /** For whoever opens it from outside. By itself it knows. */
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isDisabled?: boolean;
  className?: string;
};
const OPENS = new Set(['ArrowDown', 'ArrowUp']);

/** A field where you pick from a short list. The list lies over what stands below. */
export const Picker = <T extends string = string>({
  label,
  items,
  value,
  onChange,
  isOpen: isHeldOpen,
  onOpenChange,
  isDisabled = false,
  className = 'w-280',
}: PickerProps<T>) => {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [isOpenByItself, setIsOpenByItself] = useState(false);
  const isOpen = !isDisabled && (isHeldOpen ?? isOpenByItself);
  const setOpen = (next: boolean) => {
    setIsOpenByItself(next);
    onOpenChange?.(next);
  };
  useFloating(list, { isOpen, onClose: () => setOpen(false) });
  const openByArrow = (event: KeyboardEvent) => {
    if (isOpen || !OPENS.has(event.key)) return;
    event.preventDefault();
    setOpen(true);
  };
  return (
    <div className={`relative flex shrink-0 flex-col ${className}`}>
      <span id={`${id}-label`} className="sr-only">
        {label}
      </span>
      <button
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-list` : undefined}
        disabled={isDisabled}
        data-part="picker"
        onClick={() => setOpen(!isOpen)}
        onKeyDown={openByArrow}
        className={`relative flex h-36 w-full shrink-0 items-center justify-between gap-10 rounded-button bg-fill px-14 font-normal text-ink text-ui disabled:pointer-events-none disabled:opacity-50 ${FOCUS} ${isOpen ? 'border-picked border-ink' : 'border border-line'}`}
      >
        <span id={`${id}-value`} className="min-w-0 truncate text-start leading-140">
          {items.find((item) => item.id === value)?.label}
        </span>
        <span className="flex shrink-0 text-ink-quiet">
          <Icon name="chevron-down" size={16} />
        </span>
      </button>
      <Floating
        ref={list}
        id={`${id}-list`}
        isOpen={isOpen}
        role="listbox"
        aria-labelledby={`${id}-label`}
        onKeyDown={walkLines}
        place="absolute inset-x-0 top-full z-10 mt-6"
        className="origin-top data-up:origin-bottom"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={item.id === value}
            onClick={() => {
              onChange?.(item.id);
              setOpen(false);
            }}
            className={`${LINE} text-ink hover:bg-fill-strong ${FOCUS} ${item.id === value ? 'bg-fill-strong' : ''}`}
          >
            {item.id === value ? (
              <span className="flex shrink-0 text-ink-quiet">
                <Icon name="check" size={17} />
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate leading-140">{item.label}</span>
          </button>
        ))}
      </Floating>
    </div>
  );
};
