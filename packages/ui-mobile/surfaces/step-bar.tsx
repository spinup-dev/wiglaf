import { View } from 'react-native';
import { cx } from './classes.ts';
import { type Hue, hueBg } from './motion.ts';
import { type StepBarState, stepBarFill } from './state.ts';

export type { StepBarState };

export type StepBarProps = {
  className?: string;
  state?: StepBarState;
  label: string;
  hue: Hue;
  done: number;
  of: number;
};

/** How many steps of how many. */
export const StepBar = ({ className = '', state = 'working', label, hue, done, of: total }: StepBarProps) => {
  const { count, filled } = stepBarFill(done, total, state);
  const filledColor = state === 'done' ? 'bg-mint' : state === 'asOf' ? 'bg-ink-quiet' : hueBg(hue);
  const segments = Array.from({ length: count }, (_, index) => (
    <View
      key={index}
      className={cx('h-4 min-w-0 flex-1 rounded-full', index < filled ? filledColor : 'bg-fill-strong')}
    />
  ));
  return (
    <View
      testID="step-bar"
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: count, now: filled }}
      className={cx('relative flex shrink-0 flex-row', className)}
    >
      <View className="relative flex flex-1 shrink-0 flex-row gap-4">{segments}</View>
    </View>
  );
};
