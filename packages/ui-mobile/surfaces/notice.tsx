import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cx } from './classes.ts';
import { Icon, type IconName } from './icon.tsx';
import type { InkToken } from './theme.ts';

export type NoticeTone = 'info' | 'waiting' | 'bad';

export type NoticeProps = {
  tone?: NoticeTone;
  text: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
  className?: string;
};

const TONE: Record<NoticeTone, { box: string; icon: IconName; ink: InkToken }> = {
  info: { box: 'bg-fill-strong', icon: 'refresh', ink: '--color-ink' },
  waiting: { box: 'bg-fill-strong', icon: 'wifi-off', ink: '--color-ink' },
  bad: { box: 'bg-bad-fill', icon: 'warning', ink: '--color-bad' },
};

/** A line over a page: offline, paused, a new version. */
export const Notice = ({ tone = 'info', text, icon, actionLabel, onAction, action, className = '' }: NoticeProps) => {
  const spec = TONE[tone];
  const hasAction = Boolean(action || (actionLabel && onAction));
  const padding = hasAction ? 'pe-6 ps-14' : 'px-14';
  const actionButton =
    actionLabel && onAction ? (
      <Pressable
        testID="notice-action"
        accessibilityRole="button"
        onPress={onAction}
        className="relative flex h-38 shrink-0 flex-row items-center justify-center gap-7 rounded-button bg-panel px-14 active:bg-fill focus-ring"
      >
        <Text className="text-ui font-semibold text-ink">{actionLabel}</Text>
      </Pressable>
    ) : null;
  const trailing = action ?? actionButton;
  return (
    <View
      testID="notice"
      accessibilityRole={tone === 'bad' ? 'alert' : 'text'}
      className={cx(
        'relative flex min-h-44 shrink-0 flex-row items-center gap-10 rounded-button text-ink',
        spec.box,
        padding,
        className,
      )}
    >
      <Icon name={icon ?? spec.icon} size={17} ink={spec.ink} />
      <Text className="min-w-0 flex-1 text-ui leading-140 text-ink">{text}</Text>
      {trailing}
    </View>
  );
};
