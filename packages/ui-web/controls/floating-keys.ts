import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { isPressable, openerOf, whenGone } from './rise.ts';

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

type Box = RefObject<HTMLElement | null>;
/** `opener` opens and closes it by a press. `had` had the keyboard when it opened, and gets it back. */
type From = { opener: HTMLElement | undefined; had: HTMLElement | undefined };
const NOBODY: From = { opener: undefined, had: undefined };

const fromOf = (panel: HTMLElement): From => {
  const opener = openerOf(panel.parentElement);
  const now = document.activeElement;
  return { opener, had: now instanceof HTMLElement && now !== document.body ? now : opener };
};
const firstLineOf = (panel: HTMLElement) =>
  panel.querySelector<HTMLElement>('[aria-selected=true]') ?? panel.querySelector('button');
const giveBack = (panel: HTMLElement | null, { had }: From): void => {
  const isLost = document.activeElement === document.body || panel?.contains(document.activeElement);
  if (isLost) had?.focus({ preventScroll: true });
};

/** The keyboard goes to the first line, or the chosen one, when the window opens. It goes back to where it was when the window closes, or is taken out of the page. */
const useFocusInside = (box: Box, isOpen: boolean, isNews: boolean): RefObject<From> => {
  const from = useRef(NOBODY);
  const isOpenNow = useRef(isOpen);
  isOpenNow.current = isOpen;
  const wasShut = useRef(false);
  useLayoutEffect(() => {
    const panel = box.current;
    if (!isOpen || !panel) {
      giveBack(panel, from.current);
      wasShut.current = true;
      return undefined;
    }
    from.current = fromOf(panel);
    const isJustOpened = wasShut.current || (isNews && from.current.had);
    if (isJustOpened) firstLineOf(panel)?.focus({ preventScroll: true });
    return () => {
      if (isOpenNow.current) giveBack(panel, from.current);
    };
  }, [box, isOpen, isNews]);
  return from;
};

export type FloatingUse = {
  isOpen: boolean;
  onClose?: (() => void) | undefined;
  /** When it's open from its first moment in the page, somebody may just have opened it. Otherwise it was drawn so, and takes no keyboard. */
  isNews?: boolean;
};
/** What closes a small window: Esc, a press outside, the keyboard going elsewhere, and what opened it scrolling away. A press on what opened it is left to that. */
export const useFloating = (box: Box, { isOpen, onClose, isNews = false }: FloatingUse): void => {
  const from = useFocusInside(box, isOpen, isNews);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!isOpen) return undefined;
    const { opener, had } = from.current;
    const own = [box.current, opener, isPressable(had) ? had : undefined];
    const leave = ({ target }: Event) => {
      if (target instanceof Node && !own.some((one) => one?.contains(target))) close.current?.();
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
    const stopWatching = whenGone(opener, () => close.current?.());
    return () => {
      document.removeEventListener('pointerdown', leave, true);
      document.removeEventListener('focusin', leave);
      document.removeEventListener('keydown', closeByKey, true);
      stopWatching();
    };
  }, [box, isOpen, from]);
};
