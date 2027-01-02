import { movements, type Track } from '@app/tokens';
import { useReducedMotion } from 'motion/react';
import { type RefObject, useLayoutEffect, useRef } from 'react';

export type FaceState = 'here' | 'working' | 'needsYou' | 'notSure' | 'notLooking' | 'resting';

/** Which of the six drawn faces shows a state. */
const DRAWN: Record<FaceState, string> = {
  working: 'a',
  needsYou: 'b',
  notSure: 'c',
  notLooking: 'd',
  here: 'e',
  resting: 'f',
};
const { length: LENGTH, tracks: TRACKS } = movements.faces;
/** The six are drawn 76 px wide, and a figure measures itself in 64 parts. So the numbers hold for every size. */
const PART = 64 / 76;
/** Where a blink closes, in the figure's own parts: the middle of the eyes. */
const MIDDLE = '32px 36.24px';
const STILL = '0px 0px';

const ofFace = (state: FaceState, layer: 'eyes' | 'open', prop: string): Track[] =>
  TRACKS.filter((track) => track.el === `${DRAWN[state]}-${layer}` && track.prop === prop);
const curveOf = (el: Element, name: string): string =>
  getComputedStyle(el).getPropertyValue(`--ease-${name}`).trim() || 'linear';

type Turn = Pick<Track, 'at' | 'for' | 'ease'> & { from: string; to: string };
const placeOf = (x: number | undefined, y: number | undefined): string =>
  `${Number(x ?? 0) * PART}px ${Number(y ?? 0) * PART}px`;
const looksOf = (state: FaceState): Turn[] => {
  const down = ofFace(state, 'eyes', 'y');
  const turns = ofFace(state, 'eyes', 'x').map((x, index) => ({
    ...x,
    from: placeOf(Number(x.from), Number(down[index]?.from)),
    to: placeOf(Number(x.to), Number(down[index]?.to)),
  }));
  // Only work goes round and round. Another face looks where it looks once, and stays so: the way back is for the demo.
  return state === 'working' ? turns : turns.slice(0, 1);
};
const blinksOf = (state: FaceState, layer: 'eyes' | 'open'): Turn[] =>
  ofFace(state, layer, 'sy').map((track) => ({ ...track, from: `1 ${track.from}`, to: `1 ${track.to}` }));
/** Whatever the eyes did before, they come back from there: their old look fades out under the new one. */
const comeBack = (eyes: Element, from: string): Animation[] => {
  const back = ofFace('needsYou', 'eyes', 'y').at(-1);
  if (!back || from === STILL) return [];
  const timing = { duration: back.for, easing: curveOf(eyes, back.ease) };
  return [eyes.animate({ translate: [from, STILL] }, { ...timing, composite: 'add' })];
};

const play = (el: Element, prop: 'translate' | 'scale', turns: Turn[], timing: KeyframeAnimationOptions) => {
  const [first, last] = [turns[0], turns.at(-1)];
  if (!first || !last) return [];
  const share = (ms: number) => Math.min(1, Math.max(0, ms / LENGTH));
  const frames: Keyframe[] = [
    { offset: 0, [prop]: first.from },
    ...turns.flatMap((turn) => [
      { offset: share(turn.at), [prop]: turn.from, easing: curveOf(el, turn.ease) },
      { offset: share(turn.at + turn.for), [prop]: turn.to },
    ]),
    { offset: 1, [prop]: last.to },
  ];
  return [el.animate(frames, { duration: LENGTH, fill: 'both', ...timing })];
};

const hold = (one: Animation, isHeld: boolean): void => (isHeld ? one.pause() : one.play());
/** Nothing moves that nobody sees: off the screen, or in a tab in the back, it stands still until it's seen again. */
const onlyWhileSeen = (el: Element, all: readonly Animation[]): (() => void) => {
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
/** Each helper blinks at its own time, so a row of them never does it together. */
const startOf = (helper: string | undefined): number =>
  [...(helper ?? '')].reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) % LENGTH, 0) / LENGTH;

/** Gives a face its life. False when the person asked for less motion: then the figure is drawn with its look, and stands still. */
export const useFaceMoves = (
  figure: RefObject<SVGSVGElement | null>,
  state: FaceState,
  helper: string | undefined,
): boolean => {
  const isAlive = !useReducedMotion();
  const now = useRef(STILL);
  useLayoutEffect(() => {
    const svg = figure.current;
    const eyes = svg?.querySelector<SVGGElement>('[data-move$="eyes"]');
    const open = svg?.querySelector<SVGGElement>('[data-move$="open"]');
    if (!isAlive || !svg || !eyes || !open) return undefined;
    const round = state === 'working' ? { iterations: Number.POSITIVE_INFINITY, iterationStart: startOf(helper) } : {};
    for (const el of [eyes, open]) el.style.transformOrigin = MIDDLE;
    const all = [
      ...play(eyes, 'translate', looksOf(state), round),
      ...comeBack(eyes, now.current),
      ...play(eyes, 'scale', blinksOf(state, 'eyes'), round),
      ...play(open, 'scale', blinksOf(state, 'open'), round),
    ];
    const stopWatching = onlyWhileSeen(svg, all);
    return () => {
      const { translate } = getComputedStyle(eyes);
      now.current = translate === 'none' ? STILL : translate;
      stopWatching();
      for (const one of all) one.cancel();
    };
  }, [figure, state, helper, isAlive]);
  return isAlive;
};
