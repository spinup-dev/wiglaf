import { type Change, type MovementName, sizes, themes, times, transition } from '@app/tokens';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, useColorScheme } from 'react-native';

export const T = themes.light;
export const D = themes.dark;
export const S = sizes;
export const TM = times;
export const F = sizes.type;

/** Pick light/dark token by name. Components accept an optional override. */
export type Tone = 'light' | 'dark';
export type Palette = Record<keyof typeof themes.light, string>;

export const tone = (t: Tone): Palette => (t === 'dark' ? themes.dark : themes.light) as Palette;

/** The phone's theme follows the system unless a caller pins one. */
export const useToneName = (override?: Tone): Tone => {
  const scheme = useColorScheme();
  return override ?? (scheme === 'dark' ? 'dark' : 'light');
};

export const useTone = (override?: Tone): Palette => tone(useToneName(override));

/** The system's less-motion setting, as a value React can re-render on. */
export const useReduceMotion = (): boolean => {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (alive) setReduce(on);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
};

export type Beat = { duration: number; delay: number; easing: (n: number) => number };

export type BeatAt = number | { nth?: number; since?: number };

/** One change from design/motion.json, ready for React Native's Animated.timing. */
export const beat = (name: MovementName, part: string, prop: string, at: BeatAt = 0): Beat => {
  const nth = typeof at === 'number' ? at : (at.nth ?? 0);
  const change: Change = transition(name, part, prop, nth);
  const start = typeof at === 'number' ? change.delay : (at.since ?? change.delay);
  return {
    duration: change.duration,
    delay: Math.max(0, change.delay - start),
    easing: Easing.bezier(...change.ease),
  };
};

/** Text line height from the design's leading token. */
export const leading = (size: number, factor: number): number => Math.round(size * factor);

/** Move an Animated value, unless the person asked for less motion: then it is simply there. */
export const run = (value: Animated.Value, to: number, spec: Beat, reduce: boolean): void => {
  if (reduce) {
    value.setValue(to);
    return;
  }
  Animated.timing(value, {
    toValue: to,
    duration: spec.duration,
    delay: spec.delay,
    easing: spec.easing,
    useNativeDriver: true,
  }).start();
};

/** Move a value that changes layout (height or width), without the native driver. */
export const runLayout = (value: Animated.Value, to: number, spec: Beat, reduce: boolean): void => {
  if (reduce) {
    value.setValue(to);
    return;
  }
  Animated.timing(value, {
    toValue: to,
    duration: spec.duration,
    delay: spec.delay,
    easing: spec.easing,
    useNativeDriver: false,
  }).start();
};

/** Turn a value 0 to 1 again and again, unless less motion was asked for. Returns the stop. */
export const spin = (value: Animated.Value, spec: Beat, reduce: boolean): (() => void) => {
  if (reduce) {
    value.setValue(0);
    return () => undefined;
  }
  value.setValue(0);
  const loop = Animated.loop(
    Animated.timing(value, {
      toValue: 1,
      duration: spec.duration,
      delay: spec.delay,
      easing: spec.easing,
      useNativeDriver: true,
    }),
  );
  loop.start();
  return () => loop.stop();
};
