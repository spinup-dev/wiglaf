import { transition } from '@app/tokens';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { cx } from './classes.ts';
import { timingOf } from './motion.ts';

export type SkeletonShape = 'rows' | 'cards' | 'text';

export type SkeletonProps = {
  shape: SkeletonShape;
  /** Nothing is shown before 200 ms by default. Pass 0 when the caller already waited. */
  delayMs?: number;
  /** Keeps the grey still, for a drawing that moves it itself. */
  isStill?: boolean;
  label?: string;
  className?: string;
};

const DELAY_MS = 200;
const ROW_BARS = [
  ['w-190', 'w-110'],
  ['w-150', 'w-130'],
  ['w-170', 'w-90'],
] as const;
const TEXT_SHARES = ['96%', '88%', '52%'] as const;
const CARD_SHARE = '70%';
const CARD_KEYS = [0, 1];

const LIGHTER = timingOf(transition('waiting', 'grey', 'opacity', 0));
const DARKER = timingOf(transition('waiting', 'grey', 'opacity', 1));
const DIM = Number(transition('waiting', 'grey', 'opacity', 0).from);
const BRIGHT = Number(transition('waiting', 'grey', 'opacity', 0).to);
const LOOPS = -1;

const SkeletonRows = () => {
  const rows = ROW_BARS.map(([top, bottom]) => (
    <View key={top} className="relative flex h-58 shrink-0 flex-row items-center gap-12 border-b border-line">
      <View className="h-36 w-36 shrink-0 rounded-button bg-fill-strong" />
      <View className="relative flex shrink-0 flex-col gap-7">
        <View className={cx('h-12 rounded-full bg-fill-strong', top)} />
        <View className={cx('h-10 rounded-full bg-fill-strong', bottom)} />
      </View>
    </View>
  ));
  return <View className="relative flex w-full shrink-0 flex-col">{rows}</View>;
};

const SkeletonCards = () => {
  const cards = CARD_KEYS.map((card) => (
    <View
      key={card}
      className="relative flex min-w-0 flex-1 shrink-0 flex-col gap-10 rounded-button border border-line bg-panel p-14"
    >
      <View className="h-80 w-full shrink-0 rounded-button bg-fill-strong" />
      <View className="h-12 rounded-full bg-fill-strong" style={{ width: CARD_SHARE }} />
    </View>
  ));
  return <View className="relative flex w-full shrink-0 flex-row gap-12">{cards}</View>;
};

const SkeletonText = () => {
  const lines = TEXT_SHARES.map((share) => (
    <View key={share} className="h-12 rounded-full bg-fill-strong" style={{ width: share }} />
  ));
  return <View className="relative flex w-full shrink-0 flex-col gap-10">{lines}</View>;
};

/** The shape of what is coming. After 200 ms, never before, lighter and darker slowly, with no shine. */
export const Skeleton = ({ shape, delayMs = DELAY_MS, isStill = false, label, className = '' }: SkeletonProps) => {
  const reduceMotion = useReducedMotion();
  const [isVisible, setVisible] = useState(delayMs <= 0);
  const pulse = useSharedValue(DIM);

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return undefined;
    }
    setVisible(false);
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  useEffect(() => {
    if (reduceMotion || isStill) {
      pulse.value = isStill ? 1 : BRIGHT;
      return undefined;
    }
    const there = withTiming(BRIGHT, LIGHTER);
    const back = withTiming(DIM, DARKER);
    pulse.value = withRepeat(withSequence(there, back), LOOPS, false);
    return () => cancelAnimation(pulse);
  }, [isStill, pulse, reduceMotion]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  if (!isVisible) return null;
  return (
    <Animated.View
      testID="skeleton"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={style}
      className={cx('relative flex shrink-0 flex-col', className)}
    >
      {shape === 'rows' ? <SkeletonRows /> : shape === 'cards' ? <SkeletonCards /> : <SkeletonText />}
    </Animated.View>
  );
};
