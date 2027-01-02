import { brand, type Trade } from '@app/brand';
import { transition } from '@app/tokens';
import { useReducedMotion } from 'motion/react';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { Figure } from '../controls/figure.tsx';

/** A figure measures itself in 64 parts. The movement is drawn with one of 46 px. */
const [PARTS, DRAWN] = [64, 46];
const RATIO = 62 / 64;
const of = (part: string, prop: string, nth: number) => transition('yesCardComes', part, prop, nth);
const [LOOKS_UP, SHUTS, OPENS] = [of('f-eyes', 'y', 1), of('f-open', 'sy', 0), of('f-open', 'sy', 1)];
const curve = (ease: readonly number[]): string => `cubic-bezier(${ease.join(', ')})`;

const lookUp = (eyes: Element): Animation => {
  const down = (Number(LOOKS_UP.from) * PARTS) / DRAWN;
  return eyes.animate([{ translate: `0px ${down}px` }, { translate: '0px 0px' }], {
    delay: LOOKS_UP.delay,
    duration: LOOKS_UP.duration,
    easing: curve(LOOKS_UP.ease),
    fill: 'backwards',
  });
};
const blink = (el: Element): Animation => {
  const length = OPENS.delay + OPENS.duration - SHUTS.delay;
  const [open, shut] = [`1 ${SHUTS.from}`, `1 ${SHUTS.to}`];
  const frames = [
    { offset: 0, scale: open, easing: curve(SHUTS.ease) },
    { offset: SHUTS.duration / length, scale: shut },
    { offset: (OPENS.delay - SHUTS.delay) / length, scale: shut, easing: curve(OPENS.ease) },
    { offset: 1, scale: open },
  ];
  return el.animate(frames, { delay: SHUTS.delay, duration: length });
};

/** It looks up at you and blinks, once, when the card comes. After that it stands still: nobody decides well in a hurry. */
const useLooksUp = (figure: RefObject<SVGSVGElement | null>, isNew: boolean): void => {
  const isAlive = !useReducedMotion() && isNew;
  useLayoutEffect(() => {
    const eyes = figure.current?.querySelector('[data-move="f-eyes"]');
    const open = figure.current?.querySelector('[data-move="f-open"]');
    if (!isAlive || !eyes || !open) return undefined;
    const all = [lookUp(eyes), blink(eyes), blink(open)];
    return () => {
      for (const one of all) one.cancel();
    };
  }, [figure, isAlive]);
};

export type ApprovalFigureProps = { who: Trade | 'main'; size: number; isNew: boolean };
/** Who asks: a friendly face with its shield. */
export const ApprovalFigure = ({ who, size, isNew }: ApprovalFigureProps) => {
  const figure = useRef<SVGSVGElement>(null);
  useLooksUp(figure, isNew);
  return (
    <Figure
      ref={figure}
      trade={who === 'main' ? brand.written : who}
      width={size}
      height={Math.round(size * RATIO)}
      mood="smile"
      shield
      move="f-"
    />
  );
};
