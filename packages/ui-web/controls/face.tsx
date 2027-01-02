import { figure as figureOf, type Mood, type Shape, type Trade } from '@app/brand';
import { type ReactNode, useId } from 'react';

export type FaceState = 'here' | 'working' | 'needsYou' | 'notSure' | 'notLooking' | 'resting';

export type FaceProps = {
  /** A helper id, or one of the trades. */
  helper?: string;
  trade?: Trade;
  state?: FaceState;
  size?: number;
  tile?: boolean;
};

const TRADES: readonly Trade[] = ['wiglaf', 'web', 'code', 'numbers', 'writing', 'people'];
const TRADE_TINT: Record<Trade, string> = {
  wiglaf: 'bg-coral-tint',
  web: 'bg-sky-tint',
  code: 'bg-mint-tint',
  numbers: 'bg-amber-tint',
  writing: 'bg-pink-tint',
  people: 'bg-violet-tint',
};
const LOOKS: Record<FaceState, { look?: readonly [number, number]; shut?: boolean }> = {
  here: {},
  working: { look: [-2, 2] },
  needsYou: { look: [0, -3] },
  notSure: { look: [3, -1] },
  notLooking: { shut: true },
  resting: {},
};
const tradeOf = (helper: string | undefined, trade: Trade | undefined): Trade => {
  if (trade) return trade;
  if (helper && TRADES.includes(helper as Trade)) return helper as Trade;
  if (helper === 'main') return 'wiglaf';
  return 'web';
};

type FigureProps = {
  trade: Trade;
  size: number;
  look?: readonly [number, number] | undefined;
  shut?: boolean | undefined;
  mood?: Mood | undefined;
  shield?: boolean | undefined;
  layers?: readonly string[] | undefined;
};

const ShapeNode = ({
  shape,
  bodyId,
  clipId,
}: {
  shape: Shape;
  bodyId: string;
  clipId: string;
}): ReactNode => {
  const at = { ...shape.at };
  if (at.fill === 'url(#body)') at.fill = `url(#${bodyId})`;
  const rim = shape.layer === 'shield' && shape.tag === 'circle' && String(at.r) === '13.6';
  const props = rim ? { ...at, className: 'fill-white dark:fill-on-hue' } : at;
  const node =
    shape.tag === 'path' ? (
      <path {...props} />
    ) : shape.tag === 'circle' ? (
      <circle {...props} />
    ) : shape.tag === 'ellipse' ? (
      <ellipse {...props} />
    ) : (
      <rect {...props} />
    );
  if (!shape.clip) return node;
  return <g clipPath={`url(#${clipId})`}>{node}</g>;
};

/** The drawn figure of a helper or Wiglaf. The theme's rim is a class, so one drawing fits both themes. */
export const Figure = ({ trade, size, look, shut, mood, shield, layers }: FigureProps) => {
  const uid = useId().replaceAll(':', '');
  const drawing = figureOf({
    trade,
    size,
    theme: 'dark',
    ...(look ? { look } : {}),
    ...(shut ? { shut } : {}),
    ...(mood ? { mood } : {}),
    ...(shield === undefined ? {} : { shield }),
  });
  const bodyId = `${uid}-body`;
  const clipId = `${uid}-clip`;
  const shown = layers ? drawing.shapes.filter((shape) => shape.layer && layers.includes(shape.layer)) : drawing.shapes;
  const height = (size * 62) / 64;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 3 64 64"
      preserveAspectRatio="none"
      width={size}
      height={height}
      aria-hidden
      className="shrink-0"
    >
      <defs>
        {drawing.gradient ? (
          <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={drawing.gradient[0]} />
            <stop offset="1" stopColor={drawing.gradient[1]} />
          </linearGradient>
        ) : null}
        {drawing.clip ? (
          <clipPath id={clipId}>
            <path d={drawing.clip} />
          </clipPath>
        ) : null}
      </defs>
      {shown.map((shape, index) => (
        <ShapeNode key={`${shape.layer ?? 'shape'}-${index}`} shape={shape} bodyId={bodyId} clipId={clipId} />
      ))}
    </svg>
  );
};

/** Wiglaf or a helper. */
export const Face = ({ helper, trade, state = 'here', size = 40, tile = true }: FaceProps) => {
  const which = tradeOf(helper, trade);
  const look = LOOKS[state];
  const figureSize = tile ? size * 0.88 : size;
  if (!tile) return <Figure trade={which} size={figureSize} look={look.look} shut={look.shut} />;
  const corner = size <= 28 ? 'rounded-chip' : 'rounded-button';
  return (
    <span
      className={`relative flex shrink-0 items-end justify-center overflow-hidden ${corner} ${TRADE_TINT[which]}`}
      style={{ width: size, height: size }}
    >
      <Figure trade={which} size={figureSize} look={look.look} shut={look.shut} shield={false} />
    </span>
  );
};
