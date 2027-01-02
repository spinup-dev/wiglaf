import type { ComponentType } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { surfaceMoves } from './drawn-moves.tsx';
import { surfaceParts } from './drawn-parts.tsx';

/** Every surface of the phone kit, in every state it is drawn in, and the five movements it plays. */
export const drawn: Drawn<ComponentType> = {
  parts: surfaceParts,
  moves: surfaceMoves,
};
