import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icon.tsx';

export type PickerItem<T extends string = string> = { id: T; label: string };

export type PickerProps<T extends string = string> = {
  /** Also read by a screen reader. */
  label: string;
  items: readonly PickerItem<T>[];
  value: T;
  onChange?: (id: T) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isDisabled?: boolean;
  className?: string;
};

/** A field where you pick from a short list. */
export const Picker = <T extends string = string>({
  label,
  items,
  value,
  onChange,
  isOpen: controlledOpen,
  onOpenChange,
  isDisabled = false,
  className = 'w-280',
}: PickerProps<T>) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = items.find((item) => item.id === value) ?? items[0];

  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!isOpen) return;
    const close = () => {
      if (controlledOpen === undefined) setUncontrolledOpen(false);
      onOpenChange?.(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, controlledOpen, onOpenChange]);

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' && !isOpen) {
      event.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div ref={rootRef} className={`relative flex shrink-0 flex-col gap-6 ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        disabled={isDisabled}
        data-part="picker"
        onClick={() => setOpen(!isOpen)}
        onKeyDown={onTriggerKey}
        className={`relative flex shrink-0 w-full h-36 rounded-button bg-fill items-center justify-between px-14 text-ink text-ui font-normal focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 ${
          isOpen ? 'border-picked border-ink' : 'border border-line'
        }`}
      >
        <span className="min-w-0 truncate leading-140 text-start">{selected?.label ?? ''}</span>
        <span className="flex shrink-0 text-ink-quiet">
          <Icon name="chevron-down" size={16} />
        </span>
      </button>
      {isOpen ? (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          data-part="panel"
          className="relative flex shrink-0 flex-col bg-panel border border-line rounded-panel shadow-lift overflow-hidden w-full p-6 gap-1"
        >
          {items.map((item) => {
            const isSelected = item.id === value;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(item.id);
                  setOpen(false);
                }}
                className={`relative flex shrink-0 h-36 items-center gap-11 px-10 rounded-chip text-ink text-ui font-medium text-start focus-visible:focus-ring ${
                  isSelected ? 'bg-fill-strong' : 'bg-transparent hover:bg-fill-strong'
                }`}
              >
                {isSelected ? (
                  <span className="flex shrink-0 text-ink-quiet">
                    <Icon name="check" size={17} />
                  </span>
                ) : null}
                <span className="min-w-0 leading-140 flex-1 truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
