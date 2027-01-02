/** The ring around what has the keyboard, and never after a press of the pointer. */
export const FOCUS = 'focus-visible:focus-ring';
/** What a press does to a thing: 3% smaller at once, and back a little slower. Its colors change on their own times. The ring isn't in the list, because it never fades. */
export const PRESS =
  'ease-press active:scale-97 transition-[background-color,border-color,color,scale] [transition-duration:var(--time-leave),var(--time-swap),var(--time-press),var(--time-press)] active:[transition-duration:var(--time-leave),var(--time-swap),var(--time-press),var(--time-tap)]';
