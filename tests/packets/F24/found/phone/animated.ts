// React Native's Animated with a real clock, so that a movement can be looked at while it goes.
import { createElement, type FC, useEffect, useLayoutEffect, useReducer } from 'react';
import { heard, settings } from './settings.ts';
import { type Live, livesIn } from './style.ts';

type Ends = (end: { finished: boolean }) => void;
type Going = { start(done?: Ends): void; stop(): void };
type Spec = {
  useNativeDriver?: boolean;
  toValue: number;
  duration?: number;
  delay?: number;
  easing?: (n: number) => number;
};
type Ranges = { inputRange: number[]; outputRange: (number | string)[] };

/** Every number in the style of one box. */
type Group = { goNative(): void };
const MIXED =
  'Attempting to run JS driven animation on animated node that has been moved to "native" earlier by starting an ' +
  'animation with `useNativeDriver: true`';

/** A number that the phone itself moves takes along every other number in the same style, and from then on none of them can
 *  be moved from here. So says React Native 0.88: __makeNative in Libraries/Animated/nodes, and start in animations/Animation.js. */
class Value implements Live {
  isNative = false;
  readonly groups = new Set<Group>();
  private at: number;
  private readonly tells = new Set<() => void>();
  halt: (() => void) | undefined;
  constructor(at: number) {
    this.at = at;
  }
  goNative(): void {
    if (this.isNative) return;
    this.isNative = true;
    for (const group of this.groups) group.goNative();
  }
  read = (): number => this.at;
  follow = (tell: () => void): (() => void) => {
    this.tells.add(tell);
    return () => this.tells.delete(tell);
  };
  move(at: number): void {
    this.at = at;
    for (const tell of this.tells) tell();
  }
  setValue(at: number): void {
    this.stopAnimation();
    this.move(at);
  }
  stopAnimation(): void {
    this.halt?.();
    this.halt = undefined;
  }
  interpolate({ inputRange, outputRange }: Ranges): Live {
    const [a = 0, b = 1] = inputRange;
    const [from = 0, to = 0] = outputRange;
    const unit = String(from).replace(/^[-\d.]+/, '');
    const read = () => {
      const part = (this.at - a) / (b - a);
      const value = Number.parseFloat(String(from)) * (1 - part) + Number.parseFloat(String(to)) * part;
      return unit ? `${value}${unit}` : value;
    };
    return { read, follow: this.follow, of: this };
  }
}

/** How far a movement is, from 0 to 1. */
const partOf = (gone: number, duration: number): number => (duration ? Math.min(1, Math.max(0, gone / duration)) : 1);
const timing = (value: Value, { toValue, easing = (n) => n, ...spec }: Spec): Going => ({
  start: (done) => {
    if (spec.useNativeDriver) value.goNative();
    else if (value.isNative) throw new Error(MIXED);
    const [duration, delay] = [(spec.duration ?? 500) * settings.slow, (spec.delay ?? 0) * settings.slow];
    value.stopAnimation();
    const from = value.read();
    heard.runs.push({ from, to: toValue, duration, delay });
    const begun = performance.now() + delay;
    let frame = 0;
    const end = (finished: boolean) => {
      cancelAnimationFrame(frame);
      value.halt = undefined;
      done?.({ finished });
    };
    value.halt = () => end(false);
    const step = () => {
      const gone = performance.now() - begun;
      if (gone >= 0) value.move(from + (toValue - from) * easing(partOf(gone, duration)));
      if (gone < duration) frame = requestAnimationFrame(step);
      else end(true);
    };
    frame = requestAnimationFrame(step);
  },
  stop: () => value.stopAnimation(),
});
const loop = (one: Going): Going => {
  let isOn = true;
  const again: Ends = ({ finished }) => {
    if (finished && isOn) one.start(again);
  };
  return {
    start: () => one.start(again),
    stop: () => {
      isOn = false;
      one.stop();
    },
  };
};
const parallel = (all: Going[]): Going => ({
  start: () => {
    for (const one of all) one.start();
  },
  stop: () => {
    for (const one of all) one.stop();
  },
});

/** Ties the numbers of one style to each other for as long as the box stands. */
const together = (lives: Live[]): (() => void) => {
  const values = lives.map((live) => live.of ?? live).filter((one) => one instanceof Value);
  const group: Group = {
    goNative: () => {
      for (const value of values) value.goNative();
    },
  };
  for (const value of values) value.groups.add(group);
  if (values.some((value) => value.isNative)) group.goNative();
  return () => {
    for (const value of values) value.groups.delete(group);
  };
};

/** A box whose style moves is drawn again each time a number in it changes. */
export const moving = <P extends { style?: unknown }>(Plain: FC<P>): FC<P> => {
  const Moving: FC<P> = (props) => {
    const [, again] = useReducer((n: number) => n + 1, 0);
    useLayoutEffect(() => together(livesIn(props.style)));
    useEffect(() => {
      const stops = livesIn(props.style).map((live) => live.follow(again));
      return () => {
        for (const stop of stops) stop();
      };
    });
    return createElement(Plain, props);
  };
  return Moving;
};
export const clockwork = { Value, timing, loop, parallel };

const along = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
export const Easing = {
  linear: (n: number) => n,
  bezier: (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
    let [low, high] = [0, 1];
    for (let i = 0; i < 24; i += 1) {
      const t = (low + high) / 2;
      if (along(t, x1, x2) < x) low = t;
      else high = t;
    }
    return along((low + high) / 2, y1, y2);
  },
};
