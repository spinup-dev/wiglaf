import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cx } from './classes.ts';

export type RowProps = {
  lead?: ReactNode;
  title: string;
  sub?: string;
  end?: ReactNode;
  /** The page this row leads to, when a router is wired to onPress. */
  href?: string;
  size?: 'normal' | 'small';
  isChosen?: boolean;
  isUnread?: boolean;
  isDisabled?: boolean;
  /** Drawn pressed, without a finger. */
  isPressed?: boolean;
  /** Drawn with the keyboard ring, without a keyboard. */
  isFocused?: boolean;
  onPress?: () => void;
  className?: string;
};

type RowTone = {
  isChosen: boolean;
  isDisabled: boolean;
  isPressed: boolean;
  isInteractive: boolean;
};

const normalTone = ({ isChosen, isDisabled, isPressed, isInteractive }: RowTone): string => {
  if (isChosen || isPressed) return 'border-transparent bg-fill-strong';
  if (isDisabled) return 'border-line opacity-50';
  return isInteractive ? 'border-line active:border-transparent active:bg-fill-strong' : 'border-line';
};

const smallTone = ({ isChosen, isDisabled, isPressed, isInteractive }: RowTone): string => {
  if (isChosen || isPressed) return 'bg-fill-strong';
  if (isDisabled) return 'opacity-50';
  return isInteractive ? 'active:bg-fill-strong' : '';
};

const RowBody = ({
  size,
  lead,
  title,
  sub,
  end,
  isUnread,
}: {
  size: 'normal' | 'small';
  lead?: ReactNode;
  title: string;
  sub?: string;
  end?: ReactNode;
  isUnread: boolean;
}) => {
  if (size === 'small') {
    return (
      <>
        {lead}
        <Text numberOfLines={1} className="min-w-0 flex-1 text-ui leading-140 text-ink">
          {title}
        </Text>
        {end}
      </>
    );
  }
  const subLine = sub ? (
    <Text numberOfLines={1} className="text-small leading-140 text-ink-quiet">
      {sub}
    </Text>
  ) : null;
  const dot = isUnread ? <View className="h-9 w-9 shrink-0 rounded-full bg-coral" /> : null;
  const trailing =
    isUnread || end ? (
      <View className="relative flex shrink-0 flex-row items-center gap-10">
        {dot}
        {end}
      </View>
    ) : null;
  return (
    <>
      {lead}
      <View className="relative flex min-w-0 flex-1 shrink-0 flex-col gap-1">
        <Text numberOfLines={1} className="text-row leading-140 text-ink">
          {title}
        </Text>
        {subLine}
      </View>
      {trailing}
    </>
  );
};

/** A line in a list: a sign, a name, a line under it, something at the end. */
export const Row = ({
  lead,
  title,
  sub,
  end,
  href,
  size = 'normal',
  isChosen = false,
  isUnread = false,
  isDisabled = false,
  isPressed = false,
  isFocused = false,
  onPress,
  className = '',
}: RowProps) => {
  const isSmall = size === 'small';
  const isInteractive = Boolean(href || onPress);
  const base = isSmall
    ? 'relative flex h-44 shrink-0 flex-row items-center gap-10 rounded-chip px-10'
    : 'relative flex min-h-58 min-w-0 flex-1 shrink-0 flex-row items-center gap-12 rounded-chip border-b px-10 py-9';
  const tone = (isSmall ? smallTone : normalTone)({ isChosen, isDisabled, isPressed, isInteractive });
  const classes = cx(base, tone, isFocused && 'focus-ring', className);
  const body = <RowBody size={size} lead={lead} title={title} sub={sub} end={end} isUnread={isUnread} />;
  if (onPress) {
    return (
      <Pressable
        testID="row"
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, selected: isChosen }}
        disabled={isDisabled}
        onPress={onPress}
        className={classes}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View testID="row" accessibilityState={{ disabled: isDisabled }} className={classes}>
      {body}
    </View>
  );
};
