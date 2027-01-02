/** One shape of a drawing. `at` has the names of SVG, which react-native-svg shares. */
export type Shape = {
  tag: 'path' | 'circle' | 'ellipse' | 'rect';
  at: Record<string, string | number>;
  layer?: Layer;
  clip?: boolean;
};
export type Layer = 'body' | 'open' | 'eyes' | 'shut' | 'mouth' | 'shield';
export type Drawing = {
  viewBox: string;
  shapes: Shape[] /** What the shapes marked clip stay inside of. */;
  clip?: string /** From top to bottom, for a fill of url(#body). */;
  gradient?: [string, string];
};

const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const text = ({ tag, at }: Shape): string =>
  `<${tag} ${Object.entries(at)
    .map(([name, value]) => `${kebab(name)}="${value}"`)
    .join(' ')}/>`;

/** The drawing as SVG text, for an email, a file or a test. `id` keeps two drawings on one page apart. */
export const svgText = ({ viewBox, shapes, clip, gradient }: Drawing, id = 'w'): string => {
  const fill = gradient
    ? `<linearGradient id="${id}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${gradient[0]}"/><stop offset="1" stop-color="${gradient[1]}"/></linearGradient>`
    : '';
  const edge = clip ? `<clipPath id="${id}-clip"><path d="${clip}"/></clipPath>` : '';
  const body = shapes
    .map((shape) => (shape.clip ? `<g clip-path="url(#${id}-clip)">${text(shape)}</g>` : text(shape)))
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><defs>${fill}${edge}</defs>${body.replaceAll('url(#body)', () => `url(#${id}-body)`)}</svg>`;
};
