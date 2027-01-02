const hold = (one: Animation, isHeld: boolean): void => (isHeld ? one.pause() : one.play());
/** Nothing moves that nobody sees: off the screen, or in a tab in the back, it stands still until it's seen again. */
export const onlyWhileSeen = (el: Element, all: readonly Animation[]): (() => void) => {
  let isOnScreen = true;
  let isHeld = false;
  const settle = () => {
    const isSeen = isOnScreen && !document.hidden;
    if (isSeen !== isHeld) return;
    isHeld = !isSeen;
    for (const one of all.filter((a) => a.playState !== 'finished')) hold(one, isHeld);
  };
  const watcher = new IntersectionObserver(([entry]) => {
    isOnScreen = entry?.isIntersecting ?? true;
    settle();
  });
  watcher.observe(el);
  document.addEventListener('visibilitychange', settle);
  return () => {
    watcher.disconnect();
    document.removeEventListener('visibilitychange', settle);
  };
};
