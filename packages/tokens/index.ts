import { type Change, changesOf } from './domain/transition.ts';
import { curves, movements } from './generated.ts';

export type { Finger, Movement, Theme, Track } from './domain/shapes.ts';
export type { Change } from './domain/transition.ts';
export { email } from './email.ts';
export { curves, fonts, hues, movements, sizes, themes, times } from './generated.ts';

export type MovementName = keyof typeof movements;
/** The numbers of one change: transition('windowOpens', 'window', 'left'). Throws when the movement has no such part, so a typing mistake can't pass. */
export const transition = (name: MovementName, part: string, prop: string, nth = 0): Change => {
  const change = changesOf(movements[name], part, prop, curves)[nth];
  if (!change) throw new Error(`${name} has no change number ${nth + 1} of ${prop} on ${part}`);
  return change;
};
