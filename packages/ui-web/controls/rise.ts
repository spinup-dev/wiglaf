import { EDGE, standAt } from './placing.ts';

const PRESSABLE = 'button, a[href], summary, [role=button]';
export const isPressable = (el: Element | null | undefined): el is HTMLElement => Boolean(el?.matches(PRESSABLE));

/**
 * What opens the thing at a place: the last one to press that's written before it, in the box that holds both.
 * It isn't asked from the keyboard, because Safari gives that to no button that's pressed.
 */
export const openerOf = (place: Element | null | undefined): HTMLElement | undefined => {
  const all = [...(place?.parentElement?.querySelectorAll<HTMLElement>(PRESSABLE) ?? [])];
  return all.findLast((one) => place?.compareDocumentPosition(one) === Node.DOCUMENT_POSITION_PRECEDING);
};

/**
 * For whatever rises. Each thing in the top layer has a backdrop over the whole window. Nobody sees this one, but
 * with it the browser draws the thing apart from the page, and its shadow comes out a shade off.
 */
export const RISES = 'backdrop:hidden';
const px = (value: number): string => `${value}px`;
/** Its own size, whatever its movement makes of it at this moment, and as if nothing limited its height. */
const sizeOf = (el: HTMLElement) => ({
  width: Number.parseFloat(getComputedStyle(el).width),
  height: el.scrollHeight + el.offsetHeight - el.clientHeight,
});
const stand = (el: HTMLElement, place: HTMLElement, opener: Element, isAsWide: boolean): void => {
  const at = place.getBoundingClientRect();
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  el.style.maxWidth = px(width - 2 * EDGE);
  if (isAsWide) el.style.width = px(at.width);
  const own = sizeOf(el);
  const { left, top, most, isUp } = standAt(at, opener.getBoundingClientRect(), own, { width, height });
  const isTooHigh = own.height > most;
  Object.assign(el.style, {
    left: px(left + window.scrollX),
    top: px(top + window.scrollY),
    maxHeight: isTooHigh ? px(most) : 'none',
    overflowY: isTooHigh ? 'auto' : '',
  });
  el.toggleAttribute('data-up', isUp);
};

/** In the browser's top layer nothing cuts it. In the page it stays where it's written, so the order of reading and of Tab is the same. */
const lift = (el: HTMLElement, place: HTMLElement): void => {
  const { width } = getComputedStyle(place);
  el.popover = 'manual';
  if (!el.matches(':popover-open')) el.showPopover();
  // It goes along when the page itself scrolls, without waiting for the next frame.
  Object.assign(el.style, { position: 'absolute', inset: 'auto' });
  // A place that was as wide as what stood in it is empty now.
  if (!place.offsetWidth) place.style.width = width;
};

export type Rise = {
  /** Where it's written: an empty box that lies over the page, in the box that also holds what opens it. */
  place: HTMLElement;
  /** As wide as its place, or as its words. */
  isAsWide: boolean;
};
/**
 * Lifts a list, a menu or a hint over everything, and keeps it at its place while the page scrolls, grows or moves.
 * What's written in the flow of a page stays there, and so does all of it in a browser without a top layer.
 */
export const rise = (el: HTMLElement, { place, isAsWide }: Rise): (() => void) => {
  const isInFlow = !['absolute', 'fixed'].includes(getComputedStyle(place).position);
  const opener = openerOf(place) ?? place.parentElement;
  if (isInFlow || !opener || !('showPopover' in el)) return () => undefined;
  lift(el, place);
  let next = 0;
  const follow = () => {
    stand(el, place, opener, isAsWide);
    next = requestAnimationFrame(follow);
  };
  follow();
  return () => cancelAnimationFrame(next);
};

/** Says when something that was seen has scrolled away. What belongs to it has nothing to stand at then. */
export const whenGone = (el: Element | null | undefined, tell: () => void): (() => void) => {
  let wasSeen = false;
  const watcher = new IntersectionObserver((all) => {
    const isSeen = all.at(-1)?.isIntersecting ?? false;
    if (wasSeen && !isSeen) tell();
    wasSeen ||= isSeen;
  });
  if (el) watcher.observe(el);
  return () => watcher.disconnect();
};
