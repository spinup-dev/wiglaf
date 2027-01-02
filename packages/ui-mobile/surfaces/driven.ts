import { useEffect } from 'react';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';
import { cancelAnimation, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** A number that follows a move of design/motion.json, and jumps straight to the end when less motion is asked for. */
export const useDriven = (target: number, move: WithTimingConfig | null, initial: number): SharedValue<number> => {
  const value = useSharedValue(initial);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion || !move || move.duration === 0) {
      value.value = target;
      return undefined;
    }
    value.value = withTiming(target, move);
    return () => cancelAnimation(value);
  }, [move, reduceMotion, target, value]);
  return value;
};
