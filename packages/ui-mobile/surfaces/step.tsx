import { Text, View } from 'react-native';
import { cx } from './classes.ts';
import { Icon } from './icon.tsx';
import { HUE_BG, HUE_TINT, type Hue } from './motion.ts';

export type StepState = 'done' | 'now' | 'next' | 'stopped';

export type StepProps = {
  title: string;
  sub?: string;
  hue: Hue;
  state: StepState;
  className?: string;
};

const TITLE_TONE: Record<StepState, string> = {
  done: 'text-ink',
  now: 'font-semibold text-ink',
  next: 'text-ink-quiet',
  stopped: 'font-semibold text-ink',
};

const DOT = 'relative mt-1 flex h-20 w-20 shrink-0 flex-row items-center justify-center rounded-full';

const StepDot = ({ state, hue }: { state: StepState; hue: Hue }) => {
  if (state === 'done') {
    return (
      <View className={cx(DOT, 'bg-mint-tint')}>
        <Icon name="check" size={13} ink="--color-mint-text" />
      </View>
    );
  }
  if (state === 'now') {
    return (
      <View className={cx(DOT, HUE_TINT[hue])}>
        <View className={cx('h-8 w-8 rounded-full', HUE_BG[hue])} />
      </View>
    );
  }
  if (state === 'next') return <View className={cx(DOT, 'border-picked border-line-strong')} />;
  return (
    <View className={cx(DOT, 'bg-coral-tint')}>
      <Icon name="hand" size={12} ink="--color-coral-text" />
    </View>
  );
};

/** One step of a piece of work. */
export const Step = ({ title, sub, hue, state, className = '' }: StepProps) => {
  const subLine = sub ? <Text className="text-small leading-140 text-ink-quiet">{sub}</Text> : null;
  return (
    <View testID="step" className={cx('relative flex shrink-0 flex-row gap-11', className)}>
      <StepDot state={state} hue={hue} />
      <View className={cx('relative flex min-w-0 flex-1 shrink-0 flex-col', state !== 'stopped' && 'gap-1')}>
        <Text className={cx('text-ui leading-140', TITLE_TONE[state])}>{title}</Text>
        {subLine}
      </View>
    </View>
  );
};
