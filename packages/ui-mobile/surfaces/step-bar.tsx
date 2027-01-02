import { View } from 'react-native';
import { cx } from './classes.ts';
import { HUE_BG, type Hue } from './motion.ts';
import { type StepBarState, stepBarFill } from './state.ts';

export type { StepBarState };

export type StepBarProps = {
  done: number;
  of: number;
  hue: Hue;
  label: string;
  state?: StepBarState;
  className?: string;
};

/** How many steps of how many. */
export const StepBar = ({ done, of: total, hue, label, state = 'working', className = '' }: StepBarProps) => {
  const { count, filled } = stepBarFill(done, total, state);
  const filledColor = state === 'done' ? 'bg-mint' : state === 'asOf' ? 'bg-ink-quiet' : HUE_BG[hue];
  return (
    <View
      testID="step-bar"
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: count, now: filled }}
      className={cx('relative flex shrink-0 flex-row', className)}
    >
      <View className="relative flex flex-1 shrink-0 flex-row gap-4">
        {Array.from({ length: count }, (_, index) => (
          <View
            key={index}
            className={cx('h-4 min-w-0 flex-1 rounded-full', index < filled ? filledColor : 'bg-fill-strong')}
          />
        ))}
      </View>
    </View>
  );
};
