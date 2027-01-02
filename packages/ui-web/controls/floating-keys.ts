import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};
/** The arrows, Home and End go through the lines. They go round at the ends. */
export const walkLines = (event: KeyboardEvent<HTMLElement>): void => {
  const step = STEPS[event.key];
  const lines = [...event.currentTarget.querySelectorAll<HTMLElement>('button')];
  if (!step || !lines.length) return;
  event.preventDefault();
  lines[step(lines.indexOf(document.activeElement as HTMLElement), lines.length)]?.focus();
};

/** The keyboard goes to the first line, or the chosen one, when the window opens. It goes back to where it was when the window closes. */
const useFocusInside = (box: RefObject<HTMLElement | null>, isOpen: boolean): RefObject<Element | null> => {
  const opener = useRef<Element | null>(null);
  const wasOpen = useRef(isOpen);
  useLayoutEffect(() => {
    if (wasOpen.current === isOpen) return;
    wasOpen.current = isOpen;
    if (isOpen) {
      opener.current = document.activeElement;
      const line =
        box.current?.querySelector<HTMLElement>('[aria-selected=true]') ?? box.current?.querySelector('button');
      line?.focus({ preventScroll: true });
      return;
    }
    const isLost = document.activeElement === document.body || box.current?.contains(document.activeElement);
    if (isLost && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
  }, [box, isOpen]);
  return opener;
};

/** What closes a small window: Esc, a press outside, and the keyboard going elsewhere. A press on what opened it is left to that. */
export const useFloating = (box: RefObject<HTMLElement | null>, isOpen: boolean, onClose?: () => void): void => {
  const opener = useFocusInside(box, isOpen);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!isOpen) return undefined;
    const isOutside = (target: EventTarget | null) =>
      target instanceof Node && !box.current?.contains(target) && !opener.current?.contains(target);
    const leave = (event: Event) => {
      if (isOutside(event.target)) close.current?.();
    };
    const closeByKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || !close.current) return;
      // Only this window closes, not the sheet or the page it lies on.
      event.stopPropagation();
      close.current();
    };
    document.addEventListener('pointerdown', leave, true);
    document.addEventListener('focusin', leave);
    document.addEventListener('keydown', closeByKey, true);
    return () => {
      document.removeEventListener('pointerdown', leave, true);
      document.removeEventListener('focusin', leave);
      document.removeEventListener('keydown', closeByKey, true);
    };
  }, [box, isOpen, opener]);
};
