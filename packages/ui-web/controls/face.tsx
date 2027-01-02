import type { Mood, Trade } from '@app/brand';
import { useRef } from 'react';
import { type FaceState, useFaceMoves } from './face-moves.ts';
import { Figure } from './figure.tsx';
import { HUE_TINT, type Hue } from './hues.ts';

export type FaceProps = {
  /** What it's good at. 'main' is Wiglaf itself. */
  trade: Trade | 'main';
  /** Whose face it is. Each helper blinks at its own time. */
  helper?: string;
  state?: FaceState;
  mood?: Mood;
  /** In px: 28, 40 or bigger. */
  size?: number;
  /** Without its tile the figure stands free, and carries its shield. */
  tile?: boolean;
  /** For a screen reader, when its name doesn't stand beside it. */
  label?: string;
  move?: string;
};

const TRADE_HUE: Record<Trade, Hue> = {
  wiglaf: 'coral',
  web: 'sky',
  code: 'mint',
  numbers: 'amber',
  writing: 'pink',
  people: 'violet',
};
const LOOKS: Record<FaceState, { look?: readonly [number, number]; shut?: boolean }> = {
  here: {},
  working: { look: [-2, 2] },
  needsYou: { look: [0, -3] },
  notSure: { look: [3, -1] },
  notLooking: { shut: true },
  resting: {},
};
const SMALL = 28;
const IN_TILE = 0.88;
const RATIO = 62 / 64;
/** A figure stands on whole pixels, as a picture does. So its edges are sharp at every size. */
const figureIn = (tile: number): { width: number; height: number } => {
  const [width, side] = [tile * IN_TILE, (tile * (1 - IN_TILE)) / 2];
  return {
    width: Math.round(side + width) - Math.round(side),
    height: tile - Math.round(tile - width * RATIO),
  };
};

/** Wiglaf or a helper. Its look says how it's going, and its eyes move only while somebody sees them. */
export const Face = ({
  trade,
  helper,
  state = 'here',
  mood,
  size = 40,
  tile: hasTile = true,
  label,
  move = '',
}: FaceProps) => {
  const figure = useRef<SVGSVGElement>(null);
  const isAlive = useFaceMoves(figure, state, helper);
  const ofTrade = trade === 'main' ? 'wiglaf' : trade;
  const { look, shut } = LOOKS[state];
  const drawn = (
    <Figure
      ref={figure}
      trade={ofTrade}
      shield={!hasTile}
      move={move}
      {...(hasTile ? figureIn(size) : { width: size, height: Math.round(size * RATIO) })}
      {...(look && !isAlive ? { look } : {})}
      {...(shut ? { shut } : {})}
      {...(mood ? { mood } : {})}
    />
  );
  const named = label ? ({ role: 'img', 'aria-label': label } as const) : {};
  const box = hasTile
    ? `items-end overflow-hidden ${size > SMALL ? 'rounded-button' : 'rounded-chip'} ${HUE_TINT[TRADE_HUE[ofTrade]]}`
    : '';
  return (
    <span
      {...named}
      className={`relative flex shrink-0 justify-center ${box}`}
      style={hasTile ? { width: size, height: size } : undefined}
    >
      {drawn}
    </span>
  );
};
