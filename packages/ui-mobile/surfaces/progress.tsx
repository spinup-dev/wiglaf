import { View } from 'react-native';
import { cx } from './classes.ts';
import { HUE_BG, type Hue } from './motion.ts';
import { type ProgressState, percentOf, progressState, shareOf } from './state.ts';

export type { ProgressState };

export type ProgressProps = {
  value: number;
  of: number;
  hue?: Hue;
  label: string;
  state?: ProgressState;
  className?: string;
};

/** A share of a whole. */
export const Progress = ({ value, of: total, hue, label, state, className = '' }: ProgressProps) => {
  const share = shareOf(value, total);
  const shown = progressState(share, state);
  const fill = shown === 'full' ? 'bg-bad' : shown === 'near' ? 'bg-amber' : hue ? HUE_BG[hue] : 'bg-ink';
  return (
    <View
      testID="progress"
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: value }}
      className={cx('relative flex h-5 shrink-0 flex-row overflow-hidden rounded-full bg-fill-strong', className)}
    >
      <View className={cx('h-5 rounded-full', fill)} style={{ width: percentOf(share) }} />
    </View>
  );
};
