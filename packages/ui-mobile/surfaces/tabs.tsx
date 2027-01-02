import type { Reader } from '@app/i18n';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cx } from './classes.ts';
import { Icon, type IconName } from './icon.tsx';
import { TABS, type TabId, tabOf } from './state.ts';
import { say } from './words.ts';

export type TabsProps = {
  /** The address the open page has, or the tab itself. */
  here: string;
  unread?: boolean;
  /** Drawn with the keyboard ring on this tab. */
  focused?: TabId;
  onGo?: (tab: TabId) => void;
  labels?: Partial<Record<TabId, string>>;
  reader?: Reader;
  className?: string;
};

const SPEC: Record<TabId, { word: string; icon: IconName }> = {
  today: { word: 'tabs.today', icon: 'house' },
  tasks: { word: 'tabs.tasks', icon: 'list-checks' },
  library: { word: 'tabs.library', icon: 'library' },
};

const Tab = ({
  id,
  isHere,
  isFocused = false,
  isUnread = false,
  label,
  onPress,
}: {
  id: TabId;
  isHere: boolean;
  isFocused?: boolean;
  isUnread?: boolean;
  label: string;
  onPress?: () => void;
}) => {
  const dot = isUnread ? <View className="absolute end-40 top-4 h-9 w-9 rounded-full bg-coral" /> : null;
  return (
    <Pressable
      testID={`tab-${id}`}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isHere }}
      onPress={onPress}
      className={cx(
        'relative flex h-50 w-110 shrink-0 flex-col items-center justify-center gap-2 rounded-tile',
        isFocused && 'focus-ring',
      )}
    >
      <Icon name={SPEC[id].icon} size={22} ink={isHere ? '--color-ink' : '--color-ink-quiet'} />
      <Text className={cx('text-tiny leading-140', isHere ? 'text-ink' : 'text-ink-quiet')}>{label}</Text>
      {dot}
    </Pressable>
  );
};

/** Today, Tasks, Library: the phone's bottom tabs, 50 high above the home line. */
export const Tabs = ({ here, unread = false, focused, onGo, labels, reader, className = '' }: TabsProps) => {
  const insets = useSafeAreaInsets();
  const active = tabOf(here);
  return (
    <View
      testID="tabs"
      className={cx(
        'absolute start-0 end-0 bottom-0 flex shrink-0 flex-row items-start justify-around border-t border-line bg-pane',
        className,
      )}
      style={{ paddingBottom: insets.bottom }}
    >
      {TABS.map((id) => (
        <Tab
          key={id}
          id={id}
          isHere={active === id}
          {...(focused === id ? { isFocused: true } : {})}
          isUnread={unread && id === 'tasks'}
          label={labels?.[id] ?? say(SPEC[id].word, reader)}
          {...(onGo ? { onPress: () => onGo(id) } : {})}
        />
      ))}
    </View>
  );
};
