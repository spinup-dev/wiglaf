import { type Change, transition } from '@app/tokens';
import { useReducedMotion } from 'motion/react';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import type { ApprovalOutcome } from './approval-outcome.tsx';
import { curveOf } from './curve.ts';

/** In the drawing the answer of the other side comes this long after the press. Here the count begins with the answer. */
export const NEWS = transition('yesPressed', 'all', 'opacity').delay;

type Fold = Record<'goes' | 'comes' | 'height' | 'color', Change>;
const foldIn = (movement: 'yesPressed' | 'yesRefused', since: number): Fold => {
  const of = (part: string, prop: string): Change => {
    const change = transition(movement, part, prop);
    return { ...change, delay: Math.max(0, change.delay - since) };
  };
  return {
    goes: of('all', 'opacity'),
    comes: of('done', 'opacity'),
    height: of('card', 'h'),
    color: of('card', 'fill'),
  };
};
const AFTER_YES = foldIn('yesPressed', NEWS);
const AFTER_NO = foldIn('yesRefused', 0);
/** A no folds at once. Everything else waits for what the other side says. */
export const foldOf = (kind: ApprovalOutcome['kind'] | 'asked'): Fold => (kind === 'refused' ? AFTER_NO : AFTER_YES);

/** The card takes its new height while its old words go. Only a change of `kind` moves it: a longer note is simply there. */
export const useFold = (card: RefObject<HTMLElement | null>, kind: ApprovalOutcome['kind'] | 'asked'): void => {
  const isReduced = useReducedMotion();
  const before = useRef<{ kind: typeof kind; height: number } | undefined>(undefined);
  useLayoutEffect(() => {
    const el = card.current;
    const last = before.current;
    if (!el) return;
    const height = el.offsetHeight;
    before.current = { kind, height };
    if (!last || last.kind === kind || isReduced) return;
    const change = foldOf(kind).height;
    el.animate([{ height: `${last.height}px` }, { height: `${height}px` }], {
      delay: change.delay,
      duration: change.duration,
      easing: curveOf(change),
      fill: 'backwards',
    });
  });
};

/** What has the cursor goes away with the old words. It comes to the new ones, so a keyboard is never nowhere. */
export const useCursorStays = (
  card: RefObject<HTMLElement | null>,
  kind: ApprovalOutcome['kind'] | 'asked',
  isFirst: boolean,
): void => {
  const last = useRef<typeof kind | undefined>(undefined);
  useLayoutEffect(() => {
    const isNew = last.current === undefined;
    const isSame = last.current === kind;
    last.current = kind;
    const isInside = card.current?.contains(document.activeElement) ?? false;
    if (isSame || (isNew ? !isFirst : !isInside)) return;
    const title = card.current?.querySelector<HTMLElement>('[data-now] h2');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [card, kind, isFirst]);
};
