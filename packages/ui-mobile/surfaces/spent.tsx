import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { cx } from './classes.ts';
import { HUE_BG, type Hue } from './motion.ts';
import { percentOf, type SpentState, shareOf, spentState } from './state.ts';

export type { SpentState };

export type SpentProps = {
  spent: number;
  limit: number;
  title: string;
  amountText: string;
  note?: string;
  state?: SpentState;
  hue?: Hue;
  actions?: ReactNode;
  className?: string;
};

/** What a piece of work has cost, and where it stops. */
export const Spent = ({
  spent,
  limit,
  title,
  amountText,
  note,
  state,
  hue = 'amber',
  actions,
  className = '',
}: SpentProps) => {
  const share = shareOf(spent, limit);
  const shown = spentState(share, state);
  const isStopped = shown === 'stopped';
  const barColor = shown === 'near' ? 'bg-amber' : HUE_BG[hue];
  const bar = isStopped ? (
    <View className="h-5 w-full shrink-0 rounded-full bg-bad" />
  ) : (
    <View className="relative flex h-5 w-full shrink-0 flex-row rounded-full bg-fill-strong">
      <View className={cx('h-5 rounded-full', barColor)} style={{ width: percentOf(share) }} />
    </View>
  );
  const actionRow = actions ? <View className="relative flex shrink-0 flex-row gap-8 pt-3">{actions}</View> : null;
  const noteLine = note ? <Text className="text-small leading-140 text-ink-quiet">{note}</Text> : null;
  const tail = isStopped ? actionRow : noteLine;
  return (
    <View
      testID="spent"
      className={cx(
        'relative flex shrink-0 flex-col gap-9 bg-fill p-14',
        isStopped ? 'rounded-button' : 'rounded-tile',
        className,
      )}
    >
      <View className="relative flex shrink-0 flex-row justify-between">
        <Text className={cx('text-small leading-140', isStopped ? 'font-semibold text-ink' : 'text-ink-quiet')}>
          {title}
        </Text>
        <Text className="font-mono text-small font-medium leading-140 text-ink">{amountText}</Text>
      </View>
      {bar}
      {tail}
    </View>
  );
};
