/** The ring around what has the keyboard, as drawn: 2 px of the page, then 2 px of ink, there at once. Where the system picks its own colors, an outline takes its place. */
export const FOCUS =
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-pane';
/** What a press does to a thing: 3% smaller at once, and back a little slower. Its colors change on their own times. The ring isn't in the list, because it never fades. */
export const PRESS =
  'ease-press active:scale-97 transition-[background-color,border-color,color,scale] [transition-duration:var(--time-leave),var(--time-swap),var(--time-press),var(--time-press)] active:[transition-duration:var(--time-leave),var(--time-swap),var(--time-press),var(--time-tap)]';
