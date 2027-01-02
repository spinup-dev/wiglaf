// react-native-svg in the browser, where its parts already are.
import type { FC, SVGProps } from 'react';
import { css } from './style.ts';

type Props = Omit<SVGProps<SVGSVGElement>, 'style'> & { style?: unknown };
/** What only a phone knows stays off the page. */
const plain = (rest: object): object =>
  Object.fromEntries(Object.entries(rest).filter(([name]) => !/^(accessib|importantFor)/.test(name)));
export const Svg: FC<Props> = ({ style, color, ...rest }) => (
  <svg {...plain(rest)} style={{ flexShrink: 0, ...(color ? { color } : {}), ...css(style) }} />
);
export const Path = (p: SVGProps<SVGPathElement>) => <path {...p} />;
export const G = (p: SVGProps<SVGGElement>) => <g {...p} />;
export const ClipPath = (p: SVGProps<SVGClipPathElement>) => <clipPath {...p} />;
export const Mask = (p: SVGProps<SVGMaskElement>) => <mask {...p} />;
export const RadialGradient = (p: SVGProps<SVGRadialGradientElement>) => <radialGradient {...p} />;
export const Ellipse = (p: SVGProps<SVGEllipseElement>) => <ellipse {...p} />;
export const Line = (p: SVGProps<SVGLineElement>) => <line {...p} />;
export const Polygon = (p: SVGProps<SVGPolygonElement>) => <polygon {...p} />;
export const Polyline = (p: SVGProps<SVGPolylineElement>) => <polyline {...p} />;
export const Rect = (p: SVGProps<SVGRectElement>) => <rect {...p} />;
export const Circle = (p: SVGProps<SVGCircleElement>) => <circle {...p} />;
export const Defs = (p: SVGProps<SVGDefsElement>) => <defs {...p} />;
export const Stop = (p: SVGProps<SVGStopElement>) => <stop {...p} />;
export const LinearGradient = (p: SVGProps<SVGLinearGradientElement>) => <linearGradient {...p} />;
/** A figure comes as text. */
export const SvgXml = ({ xml, width, height }: { xml: string; width: number; height: number }) => {
  const fill = (box: HTMLSpanElement | null) => {
    if (box) box.innerHTML = xml;
  };
  return <span ref={fill} className="view" data-figure="" style={{ width, height }} />;
};
export const Pattern = (p: SVGProps<SVGPatternElement>) => <pattern {...p} />;
export const Image = (p: SVGProps<SVGImageElement>) => <image {...p} />;
