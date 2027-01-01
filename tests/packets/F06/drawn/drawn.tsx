// A small sample that really moves, so MOV-2.spec.ts can see if the movement check tells right from wrong. Nobody builds on it.
// It takes its numbers straight from design/motion.json, which a package may never do.
import type { ComponentType, CSSProperties } from 'react';
import type { Drawn, DrawnMove } from '../../../../contracts/protocol/drawn.ts';
import file from '../../../../design/motion.json';
import type { Motion } from '../../../visual/lib/drawings.ts';
import { begin, type Change, type Curve, camel, registerNumbers, STYLES, TRANSFORM, textAt, written } from './move.ts';
import {
  idOf,
  MOVEMENTS,
  type Move,
  PLANTED,
  PLANTS,
  type Plant,
  PRESSED,
  pressedIdOf,
  tracksOf,
  UNNAMED,
  unnamedIdOf,
  WAYS,
  type Way,
} from './sample.ts';
import { parts, screens } from './still.tsx';

const { motions, curves } = file as unknown as { motions: Motion[]; curves: Record<string, Curve> };
/** 'bar*' stands for as many as we like. */
const GROUP = 3;

/** Each part by its own name, and its changes in the order in which they begin. */
const changesOf = (tracks: Move[]): { start: number; changes: Change[] } => {
  const single = tracks.flatMap((track) =>
    track.el.endsWith('*')
      ? Array.from({ length: GROUP }, (_, i) => ({
          ...track,
          el: `${track.el.slice(0, -1)}${i}`,
          at: track.at + i * (track.each ?? 0),
        }))
      : [track],
  );
  const sorted = single.sort((a, b) => a.at - b.at);
  const start = Math.min(0, ...sorted.map((track) => track.at));
  const firstOf = (track: Move): Move =>
    sorted.find((other) => other.el === track.el && other.prop === track.prop) ?? track;
  const changes = sorted.map((track) => {
    const first = firstOf(track);
    const { as, digits } = first;
    return {
      ...track,
      wait: track.at - start,
      isFirst: first === track,
      ...(as === undefined ? {} : { as }),
      ...(digits === undefined ? {} : { digits }),
    };
  });
  return { start, changes };
};

const TRANSFORMED = new Set(['x', 'y', 'turn', 'scale', 'sx', 'sy']);
/** How a part looks before anything happens. */
const styleBefore = (firsts: Change[], index: number): CSSProperties => {
  const has = (prop: string): boolean => firsts.some((change) => change.prop === prop);
  const own = firsts
    .filter((change) => change.prop in STYLES)
    .map(({ prop, from }) => [camel(STYLES[prop]?.css ?? ''), written(prop, from)] as const);
  return {
    position: 'absolute',
    boxSizing: 'border-box',
    display: firsts.some((change) => change.prop === 'show' && !change.from) ? 'none' : 'flex',
    left: 20 + (index % 6) * 60,
    top: 60 + Math.floor(index / 6) * 40,
    width: 40,
    height: 24,
    backgroundColor: 'var(--fill-strong)',
    whiteSpace: 'nowrap',
    ...(has('line') ? { borderStyle: 'solid', borderWidth: 2 } : {}),
    ...([...TRANSFORMED].some(has) ? { transform: TRANSFORM } : {}),
    ...Object.fromEntries(own),
  };
};
const Part = ({
  name,
  firsts,
  index,
  isNamed,
}: {
  name: string;
  firsts: Change[];
  index: number;
  isNamed: boolean;
}) => {
  const text = firsts.find((change) => change.prop === 'text');
  return (
    <div data-own={name} {...(isNamed ? { 'data-move': name } : {})} style={styleBefore(firsts, index)}>
      {text ? textAt(text, Number(text.from)) : ''}
    </div>
  );
};

type Sample = { movement: string; way: Way; wrong?: (track: Move) => Move[]; unnamed?: string; isPressed?: boolean };
const sampleOf = ({
  movement,
  way,
  wrong = (track) => [track],
  unnamed,
  isPressed,
}: Sample): DrawnMove<ComponentType> => {
  const motion = motions.find((one) => one.id === movement);
  if (!motion) throw new Error(`motion.json has no "${movement}"`);
  const { start, changes } = changesOf(tracksOf(motion).flatMap(wrong));
  const names = [...new Set(changes.map((change) => change.el))];
  const isNamed = (name: string): boolean => name.replace(/\d+$/, '*') !== unnamed && name !== unnamed;
  const run = (): void => begin(changes, way, curves);
  const Scene = () => (
    <>
      {names.map((name, index) => (
        <Part
          key={name}
          name={name}
          index={index}
          isNamed={isNamed(name)}
          firsts={changes.filter((change) => change.el === name && change.isFirst)}
        />
      ))}
      {isPressed ? (
        <button type="button" data-part="go" onClick={run} style={{ position: 'absolute', left: 8, bottom: 8 }}>
          Go
        </button>
      ) : null}
    </>
  );
  return { Scene, play: isPressed ? [{ at: 0, press: 'go' }] : [{ at: start, run }] };
};

registerNumbers();
const honest = MOVEMENTS.flatMap((movement) =>
  WAYS.map((way) => [idOf(movement, way), sampleOf({ movement, way })] as const),
);
const wrong = (Object.keys(PLANTS) as Plant[]).flatMap((plant) =>
  PLANTED[plant].flatMap((movement) =>
    WAYS.map((way) => [idOf(movement, way, plant), sampleOf({ movement, way, wrong: PLANTS[plant] })] as const),
  ),
);
const unnamed = Object.entries(UNNAMED).map(
  ([movement, el]) => [unnamedIdOf(movement), sampleOf({ movement, way: 'transitions', unnamed: el })] as const,
);
const pressed = WAYS.map(
  (way) => [pressedIdOf(PRESSED, way), sampleOf({ movement: PRESSED, way, isPressed: true })] as const,
);

export const drawn: Drawn<ComponentType> = {
  parts,
  screens,
  moves: Object.fromEntries([...honest, ...wrong, ...unnamed, ...pressed]),
};
