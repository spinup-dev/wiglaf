import type { Change } from '@app/tokens';

/** The curve of a change, for a movement that the browser plays by itself. */
export const curveOf = ({ ease }: Change): string => `cubic-bezier(${ease.join(', ')})`;
