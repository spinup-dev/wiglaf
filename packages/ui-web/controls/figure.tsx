import { figure as figureOf, type Layer, type Mood, type Shape, type Trade } from '@app/brand';
import { type Ref, useId } from 'react';

export type FigureProps = {
  trade: Trade;
  width: number;
  height: number;
  look?: readonly [number, number] | undefined;
  shut?: boolean | undefined;
  mood?: Mood | undefined;
  shield: boolean;
  /** Comes before the names of what moves: 'a-' makes 'a-eyes' and 'a-open'. */
  move?: string;
  ref?: Ref<SVGSVGElement>;
};

/** The edge of the shield takes the color of the theme. It's the one shape of a figure that does. */
const RIM = 13.6;
const isRim = ({ layer, tag, at }: Shape): boolean => layer === 'shield' && tag === 'circle' && at.r === RIM;
/** What moves on a face: the pupils follow the work, and both close in a blink. */
const MOVES: readonly (Layer | undefined)[] = ['eyes', 'open'];

const Drawn = ({ shape, id }: { shape: Shape; id: string }) => {
  const { fill, ...at } = shape.at;
  const Tag = shape.tag;
  const drawn = isRim(shape) ? (
    <Tag {...at} className="fill-white dark:fill-on-hue" />
  ) : (
    <Tag {...at} {...(fill ? { fill: fill === 'url(#body)' ? `url(#${id}-body)` : String(fill) } : {})} />
  );
  return shape.clip ? <g clipPath={`url(#${id}-clip)`}>{drawn}</g> : drawn;
};
/** Neighbours of one layer together, so a layer can move as one. */
const layersOf = (shapes: readonly Shape[]): { layer: Layer | undefined; shapes: Shape[] }[] => {
  const layers: { layer: Layer | undefined; shapes: Shape[] }[] = [];
  for (const shape of shapes) {
    const last = layers.at(-1);
    if (last && last.layer === shape.layer) last.shapes.push(shape);
    else layers.push({ layer: shape.layer, shapes: [shape] });
  }
  return layers;
};

/** The drawn figure of Wiglaf or a helper. The theme changes one class and nothing else. */
export const Figure = ({ trade, width, height, look, shut, mood, shield, move = '', ref }: FigureProps) => {
  const id = useId();
  const drawing = figureOf({
    trade,
    shield,
    size: width,
    theme: 'dark',
    ...(look ? { look } : {}),
    ...(shut ? { shut } : {}),
    ...(mood ? { mood } : {}),
  });
  const [light, base] = drawing.gradient ?? [];
  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={drawing.viewBox}
      preserveAspectRatio="none"
      aria-hidden
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={drawing.clip} />
        </clipPath>
      </defs>
      {layersOf(drawing.shapes).map(({ layer, shapes }, at) => (
        <g
          key={`${layer}-${at}`}
          // A blink closes around the middle of the eyes.
          {...(MOVES.includes(layer)
            ? { 'data-move': `${move}${layer}`, className: 'origin-center [transform-box:fill-box]' }
            : {})}
        >
          {shapes.map((shape, index) => (
            <Drawn key={`${shape.tag}-${index}`} shape={shape} id={id} />
          ))}
        </g>
      ))}
    </svg>
  );
};
