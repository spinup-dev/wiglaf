// What a test reads off the stage: a host's classes, its style at this moment, its words, and what a screen reader is given.
import type { Host } from './react.ts';

type Style = Record<string, unknown>;

export const classesOf = (host: Host): string[] => String(host.props.className ?? '').split(/\s+/).filter(Boolean);

/** The number in a class such as h-52, or undefined. */
export const sizeIn = (host: Host, name: string): number | undefined => {
  const found = classesOf(host).find((one) => new RegExp(`^${name}-\\d+$`).test(one));
  return found ? Number(found.slice(name.length + 1)) : undefined;
};

export const styleOf = (host: Host): Style => {
  const flat = (style: unknown): Style => {
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flat));
    if (typeof style === 'function') return flat(style({ pressed: false, focused: false }));
    return (style ?? {}) as Style;
  };
  return flat(host.props.style);
};

/** One move of the transform: translateY, scale, scaleX. */
export const moveOf = (host: Host, name: string): number | undefined => {
  const moves = (styleOf(host).transform ?? []) as Record<string, number>[];
  return moves.find((move) => name in move)?.[name];
};

export const textOf = (host: Host): string =>
  host.kids.map((kid) => (typeof kid === 'string' ? kid : textOf(kid))).filter(Boolean).join(' ');

export const under = (host: Host): Host[] =>
  host.kids.flatMap((kid) => (typeof kid === 'string' ? [] : [kid, ...under(kid)]));

/** Every prop of a host and of all under it that a screen reader gets something from. */
export const heard = (host: Host): string =>
  JSON.stringify(
    [host, ...under(host)].map(({ props, kids }) => [
      Object.entries(props).filter(([name]) => /^(accessib|aria|role)/.test(name)),
      kids.filter((kid) => typeof kid === 'string'),
    ]),
  );

/** How high a press area is: its own height and what hitSlop adds above and below. */
export const pressHeight = (host: Host): number => {
  const slop = host.props.hitSlop as number | { top?: number; bottom?: number } | undefined;
  const added = typeof slop === 'number' ? slop * 2 : (slop?.top ?? 0) + (slop?.bottom ?? 0);
  return (sizeIn(host, 'h') ?? sizeIn(host, 'min-h') ?? 0) + added;
};
