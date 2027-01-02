import type { Movement, Track } from './shapes.ts';

export type Curve = readonly [number, number, number, number];
/** What Motion and Reanimated need for one change: from, to, when it starts, how long, on which curve. Seconds for Motion, so divide by 1000. */
export type Change = { from: Track['from']; to: Track['to']; delay: number; duration: number; ease: Curve };

const isPart = (track: Track, part: string): boolean => {
  if (!track.el.endsWith('*')) return track.el === part;
  const prefix = track.el.slice(0, -1);
  return part.startsWith(prefix) && /^\d+$/.test(part.slice(prefix.length));
};
/** The place of 'word7' among the parts called 'word*'. */
const placeOf = (track: Track, part: string): number =>
  track.el.endsWith('*') ? Number(part.slice(track.el.length - 1)) : 0;

/** Each change of one property of one part, in order. `windowOpens`, 'window', 'left' has one; a sheet that comes and goes has two. */
export const changesOf = (movement: Movement, part: string, prop: string, curves: Record<string, Curve>): Change[] =>
  movement.tracks
    .filter((track) => track.prop === prop && isPart(track, part))
    .sort((a, b) => a.at - b.at)
    .map((track) => {
      const ease = curves[track.ease];
      if (!ease) throw new Error(`${movement.id} names a curve that isn't there: ${track.ease}`);
      return {
        from: track.from,
        to: track.to,
        delay: track.at + placeOf(track, part) * (track.each ?? 0),
        duration: track.for,
        ease,
      };
    });
