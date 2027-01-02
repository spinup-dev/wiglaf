import type { Reader } from '@app/i18n';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cx } from './classes.ts';
import { Icon } from './icon.tsx';
import { say } from './words.ts';

export type BarProps = {
  title: string;
  sub?: string;
  /** The page back leads to, when a router is wired to onBack. */
  back?: string;
  onBack?: () => void;
  actions?: ReactNode;
  reader?: Reader;
  className?: string;
};

/** The phone's title line: back, a title, one or two signs. */
export const Bar = ({ title, sub, back, onBack, actions, reader, className = '' }: BarProps) => {
  const hasBack = back !== undefined || onBack !== undefined;
  const backButton = hasBack ? (
    <Pressable
      testID="bar-back"
      accessibilityRole="button"
      accessibilityLabel={say('back', reader)}
      onPress={onBack}
      className="relative flex h-44 w-44 shrink-0 items-center justify-center rounded-button focus-ring active:bg-fill"
    >
      <Icon name="chevron-left" size={24} ink="--color-ink" />
    </Pressable>
  ) : null;
  const subLine = sub ? (
    <Text numberOfLines={1} className="text-small leading-140 text-ink-quiet">
      {sub}
    </Text>
  ) : null;
  const actionRow = actions ? (
    <View className="relative flex shrink-0 flex-row items-center gap-4">{actions}</View>
  ) : null;
  return (
    <View
      testID="bar"
      accessibilityRole="header"
      className={cx('relative flex h-52 shrink-0 flex-row items-center gap-4 pe-14 ps-6', className)}
    >
      {backButton}
      <View className="relative flex min-w-0 flex-1 shrink-0 flex-col">
        <Text numberOfLines={1} className="text-h3 leading-120 text-ink">
          {title}
        </Text>
        {subLine}
      </View>
      {actionRow}
    </View>
  );
};
