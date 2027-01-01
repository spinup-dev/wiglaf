export { type Figure, figure, type Mood, type Trade } from './domain/figure.ts';
export { mark } from './domain/mark.ts';
export { type Drawing, type Layer, type Shape, svgText } from './domain/shape.ts';

/** The name is here and nowhere else. Where the app runs is a setting: APP_DOMAIN. */
export const brand = {
  name: 'Wiglaf',
  /** As the mark writes it beside itself. */
  written: 'wiglaf',
  site: 'wiglaf.ai',
} as const;
