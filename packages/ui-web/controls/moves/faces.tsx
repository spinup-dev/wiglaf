import { curves, movements, type Track } from '@app/tokens';
import { type ComponentType, useLayoutEffect, useRef } from 'react';
import type { DrawnMove } from '../../../../contracts/protocol/drawn.ts';
import { Figure } from '../face.tsx';

const FACE_TILES = [
  { id: 'a', trade: 'web', tint: 'bg-sky-tint', label: 'Working' },
  { id: 'b', trade: 'wiglaf', tint: 'bg-coral-tint', label: 'Needs you' },
  { id: 'c', trade: 'numbers', tint: 'bg-amber-tint', label: 'Not sure' },
  { id: 'd', trade: 'code', tint: 'bg-mint-tint', label: 'Can’t see' },
  { id: 'e', trade: 'writing', tint: 'bg-pink-tint', label: 'Done' },
  { id: 'f', trade: 'people', tint: 'bg-violet-tint', label: 'Resting' },
] as const;
type FaceTrade = (typeof FACE_TILES)[number]['trade'];

const FACE_WIDTH = 76;
const FACE_HEIGHT = (FACE_WIDTH * 62) / 64;
const FACE_LENGTH = movements.faces.length;
const FACE_TRACKS = movements.faces.tracks;
const BEZIER = ['cubic', 'bezier'].join('-');
const curveOf = (name: string): readonly [number, number, number, number] =>
  curves[name as keyof typeof curves] ?? curves.steady;
const easingOf = (name: string): string => `${BEZIER}(${curveOf(name).join(',')})`;

/** A cubic-bezier from the tokens, at progress p from 0 to 1. */
const pointAt = (points: readonly number[], p: number): number => {
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = points;
  const bez = (a: number, b: number, s: number): number =>
    3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
  let lo = 0;
  let hi = 1;
  let s = p;
  for (let i = 0; i < 24; i += 1) {
    if (bez(x1, x2, s) < p) lo = s;
    else hi = s;
    s = (lo + hi) / 2;
  }
  return bez(y1, y2, s);
};
const trackValue = (tracks: readonly Track[], time: number, fallback: number): number => {
  if (!tracks.length) return fallback;
  let value = Number(tracks[0]?.from ?? fallback);
  for (const track of [...tracks].sort((a, b) => a.at - b.at)) {
    const from = Number(track.from);
    const to = Number(track.to);
    if (time < track.at) break;
    if (!track.for || time >= track.at + track.for) {
      value = to;
      continue;
    }
    const progress = (time - track.at) / track.for;
    value = from + (to - from) * pointAt(curveOf(track.ease), progress);
    break;
  }
  return value;
};
const trackEase = (tracks: readonly Track[], time: number): string => {
  const active = tracks.find((track) => track.at <= time && time < track.at + track.for);
  return easingOf(active?.ease ?? 'steady');
};
type Keyframe = { offset: number; easing?: string } & Record<string, string | number | undefined>;
const marksOf = (tracks: readonly Track[]): number[] => {
  const marks = new Set<number>([0, FACE_LENGTH]);
  for (const track of tracks) {
    for (const at of [track.at, track.at + track.for]) {
      if (at > 0 && at < FACE_LENGTH) marks.add(at);
    }
  }
  return [...marks].sort((a, b) => a - b);
};
const framesFor = (tracks: readonly Track[], cssProp: string, asText: (time: number) => string): Keyframe[] => {
  const marks = marksOf(tracks);
  return marks.map((time, index) => ({
    offset: time / FACE_LENGTH,
    [cssProp]: asText(time),
    ...(index < marks.length - 1 ? { easing: trackEase(tracks, time) } : {}),
  }));
};
const addProp = (
  frames: Keyframe[],
  tracks: readonly Track[],
  cssProp: string,
  asText: (time: number) => string,
): void => {
  if (tracks.length) frames.push(...framesFor(tracks, cssProp, asText));
};
const framesOf = (tracks: readonly Track[]): Keyframe[] => {
  const of = (prop: string) => tracks.filter((track) => track.prop === prop);
  const xTracks = of('x');
  const yTracks = of('y');
  const sxTracks = of('sx');
  const syTracks = of('sy');
  const frames: Keyframe[] = [];
  addProp(frames, [...xTracks, ...yTracks], 'translate', (time) => {
    const x = trackValue(xTracks, time, 0);
    const y = trackValue(yTracks, time, 0);
    return `${x}px ${y}px`;
  });
  addProp(frames, [...sxTracks, ...syTracks], 'scale', (time) => {
    const sx = trackValue(sxTracks, time, 1);
    const sy = trackValue(syTracks, time, 1);
    return `${sx} ${sy}`;
  });
  const opacity = of('opacity');
  addProp(frames, opacity, 'opacity', (time) => `${trackValue(opacity, time, 1)}`);
  return frames;
};
const animationFor = (element: HTMLElement, tracks: readonly Track[]): Animation | null => {
  const frames = framesOf(tracks);
  if (!frames.length) return null;
  const merged = new Map<number, Keyframe>();
  for (const frame of frames) {
    const offset = frame.offset;
    merged.set(offset, { ...(merged.get(offset) ?? { offset }), ...frame });
  }
  const sorted = [...merged.values()].sort((a, b) => a.offset - b.offset);
  return element.animate(sorted, {
    duration: FACE_LENGTH,
    iterations: Number.POSITIVE_INFINITY,
    fill: 'both',
  });
};
const startAnimations = (root: HTMLElement): Animation[] =>
  [...root.querySelectorAll<HTMLElement>('[data-move]')].flatMap((element) => {
    const name = element.dataset.move ?? '';
    const ownTracks = FACE_TRACKS.filter((track) => track.el === name);
    const animation = ownTracks.length ? animationFor(element, ownTracks) : null;
    return animation ? [animation] : [];
  });

const LAYERS = [
  ['body', {}],
  ['open', {}],
  ['eyes', {}],
  ['shut', { shut: true }],
  ['smile', { mood: 'smile' }],
  ['oh', { mood: 'oh' }],
] as const;

const FaceColumn = ({ id, trade, tint, label }: { id: string; trade: FaceTrade; tint: string; label: string }) => (
  <div className="relative flex shrink-0 flex-col items-center gap-12">
    <div className={`relative flex shrink-0 w-88 h-88 items-end justify-center overflow-hidden rounded-panel ${tint}`}>
      <div data-move={`fig-${id}`} className="relative flex shrink-0">
        <div className="relative flex shrink-0" style={{ width: FACE_WIDTH, height: FACE_HEIGHT }}>
          {LAYERS.map(([layer, extra]) => (
            <div
              key={layer}
              data-move={`${id}-${layer}`}
              className="absolute start-0 top-0 flex shrink-0"
              style={{ transformOrigin: '50% 52%' }}
            >
              <Figure trade={trade} size={FACE_WIDTH} shield layers={[layer]} {...extra} />
            </div>
          ))}
          <div className="absolute start-0 top-0 flex shrink-0">
            <Figure trade={trade} size={FACE_WIDTH} shield layers={['shield']} />
          </div>
        </div>
      </div>
    </div>
    <span className="relative flex shrink-0 leading-140 text-small font-medium">{label}</span>
  </div>
);

let startFaces = (): void => undefined;

const FacesScene = () => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    startFaces = () => {
      if (!ref.current) return;
      startAnimations(ref.current);
    };
    return () => {
      startFaces = () => undefined;
    };
  }, []);
  return (
    <div
      ref={ref}
      className="relative flex w-720 h-210 shrink-0 items-center justify-center overflow-hidden bg-pane text-ink text-ui font-normal"
    >
      <div className="relative flex shrink-0 gap-22">
        {FACE_TILES.map((face) => (
          <FaceColumn key={face.id} {...face} />
        ))}
      </div>
    </div>
  );
};

export const facesMove: DrawnMove<ComponentType> = {
  Scene: FacesScene,
  play: [{ at: 0, run: () => startFaces() }],
};
