import { type Drawing, figure, type Mood, mark, type Shape, type Trade } from '@app/brand';
import { type ReactNode, useId } from 'react';
import { HUE_TINT, TRADE_HUE } from './motion.ts';

const FIGURE_RATIO = 62 / 64;
const SHIELD_RIM_RADIUS = 13.6;

const isShieldRim = (shape: Shape): boolean =>
  shape.layer === 'shield' && shape.tag === 'circle' && shape.at.r === SHIELD_RIM_RADIUS;

const renderShape = (shape: Shape, id: string, index: number): ReactNode => {
  const attrs: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(shape.at)) {
    if (isShieldRim(shape) && key === 'fill') continue;
    attrs[key] = value === 'url(#body)' ? `url(#${id}-body)` : value;
  }
  const className = isShieldRim(shape) ? 'fill-white dark:fill-on-hue' : undefined;
  const Tag = shape.tag;
  const node = <Tag key={index} {...attrs} className={className} />;
  return shape.clip ? (
    <g key={index} clipPath={`url(#${id}-clip)`}>
      {node}
    </g>
  ) : (
    node
  );
};

const DrawingSvg = ({ drawing, width, height }: { drawing: Drawing; width: number; height: number }) => {
  const id = useId();
  return (
    <svg width={width} height={height} viewBox={drawing.viewBox} aria-hidden className="shrink-0">
      {drawing.gradient || drawing.clip ? (
        <defs>
          {drawing.gradient ? (
            <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={drawing.gradient[0]} />
              <stop offset="1" stopColor={drawing.gradient[1]} />
            </linearGradient>
          ) : null}
          {drawing.clip ? (
            <clipPath id={`${id}-clip`}>
              <path d={drawing.clip} />
            </clipPath>
          ) : null}
        </defs>
      ) : null}
      {drawing.shapes.map((shape, index) => renderShape(shape, id, index))}
    </svg>
  );
};

/** The Wiglaf helmet mark, adapting its ink and cutout ground to the current theme. */
export const BrandMark = ({ size = 26 }: { size?: number }) => (
  <DrawingSvg
    drawing={mark({ ink: 'var(--ink)', ground: 'var(--background)', shield: 'var(--coral)' })}
    width={size}
    height={size}
  />
);

export type BrandFigureProps = {
  trade: Trade;
  size: number;
  mood?: Mood;
  shield?: boolean;
  look?: readonly [number, number];
  shut?: boolean;
};

/** A helper character rendered from @app/brand shapes. */
export const BrandFigure = ({ trade, size, mood, shield, look, shut }: BrandFigureProps) => {
  const drawing = figure({
    trade,
    size,
    theme: 'light',
    ...(mood ? { mood } : {}),
    ...(shield !== undefined ? { shield } : {}),
    ...(look ? { look } : {}),
    ...(shut !== undefined ? { shut } : {}),
  });
  return <DrawingSvg drawing={drawing} width={size} height={size * FIGURE_RATIO} />;
};

const TILE_SIZES = {
  small: { box: 'h-28 w-28 rounded-chip', figure: 24.64 },
  normal: { box: 'h-36 w-36 rounded-button', figure: 31.68 },
} as const;

/** Helper character standing inside its tinted tile. */
export const HelperTile = ({ trade, size = 'small' }: { trade: Trade; size?: keyof typeof TILE_SIZES }) => {
  const spec = TILE_SIZES[size];
  return (
    <div
      className={`relative flex shrink-0 items-end justify-center overflow-hidden ${spec.box} ${HUE_TINT[TRADE_HUE[trade]]}`}
    >
      <BrandFigure trade={trade} size={spec.figure} />
    </div>
  );
};
