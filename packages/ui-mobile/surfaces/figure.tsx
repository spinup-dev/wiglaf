import { type Drawing, figure, type Mood, type Shape, type Trade } from '@app/brand';
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { cx } from './classes.ts';
import { HUE_TINT, TRADE_HUE } from './motion.ts';
import { useTone } from './theme.ts';

const FIGURE_RATIO = 62 / 64;

const cleanId = (raw: string): string => `f${raw.replaceAll(/[^a-zA-Z0-9]/g, '')}`;

/** One shape of a drawing of @app/brand, painted with the names react-native-svg shares. */
const ShapeNode = ({ shape, id }: { shape: Shape; id: string }) => {
  const at: Record<string, string | number> = { ...shape.at };
  if (at.fill === 'url(#body)') at.fill = `url(#${id}-body)`;
  if (shape.tag === 'circle') return <Circle {...at} />;
  if (shape.tag === 'ellipse') return <Ellipse {...at} />;
  if (shape.tag === 'rect') return <Rect {...at} />;
  return <Path {...at} />;
};

const Gradient = ({ id, from, to }: { id: string; from: string; to: string }) => (
  <LinearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
    <Stop offset="0" stopColor={from} />
    <Stop offset="1" stopColor={to} />
  </LinearGradient>
);

const DrawingSvg = ({ drawing, width, height }: { drawing: Drawing; width: number; height: number }) => {
  const id = cleanId(useId());
  const gradient = drawing.gradient ? <Gradient id={id} from={drawing.gradient[0]} to={drawing.gradient[1]} /> : null;
  const clip = drawing.clip ? (
    <ClipPath id={`${id}-clip`}>
      <Path d={drawing.clip} />
    </ClipPath>
  ) : null;
  const defs =
    drawing.gradient || drawing.clip ? (
      <Defs>
        {gradient}
        {clip}
      </Defs>
    ) : null;
  const shapes = drawing.shapes.map((shape, index) =>
    shape.clip ? (
      <G key={index} clipPath={`url(#${id}-clip)`}>
        <ShapeNode shape={shape} id={id} />
      </G>
    ) : (
      <ShapeNode key={index} shape={shape} id={id} />
    ),
  );
  return (
    <Svg width={width} height={height} viewBox={drawing.viewBox} testID="figure">
      {defs}
      {shapes}
    </Svg>
  );
};

export type BrandFigureProps = {
  trade: Trade;
  size: number;
  mood?: Mood;
  shield?: boolean;
};

/** A helper character of @app/brand, in the theme the app is in now. */
export const BrandFigure = ({ trade, size, mood = 'smile', shield = true }: BrandFigureProps) => {
  const theme = useTone();
  const drawing = figure({ trade, size, theme, mood, shield });
  return <DrawingSvg drawing={drawing} width={size} height={size * FIGURE_RATIO} />;
};

const TILE = {
  small: { box: 'w-28 h-28 rounded-chip', figure: 24.64 },
  normal: { box: 'w-36 h-36 rounded-button', figure: 31.68 },
  lead: { box: 'w-40 h-40 rounded-button', figure: 35.2 },
} as const;

/** A helper character standing in the tinted tile of its trade. */
export const HelperTile = ({
  trade,
  size = 'small',
  className,
}: {
  trade: Trade;
  size?: keyof typeof TILE;
  className?: string;
}) => (
  <View
    testID="helper-tile"
    className={cx(
      'shrink-0 items-end justify-center overflow-hidden',
      TILE[size].box,
      HUE_TINT[TRADE_HUE[trade]],
      className,
    )}
  >
    <BrandFigure trade={trade} size={TILE[size].figure} />
  </View>
);
