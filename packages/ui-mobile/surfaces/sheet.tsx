import type { Reader } from '@app/i18n';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cx } from './classes.ts';
import { useSheetMotion } from './sheet-motion.ts';
import { sayIn } from './words.ts';

/** The sheet ends just above the home line, never on it. */
const ABOVE_HOME = 4;

export type SheetProps = {
  title: string;
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Covers the page with a dim and comes up from the bottom edge. Without it the sheet is drawn where it stands. */
  withBackdrop?: boolean;
  reader?: Reader;
  testID?: string;
  className?: string;
};

const SheetPanel = ({
  title,
  children,
  insetsBottom,
  testID,
  className,
}: {
  title: string;
  children: ReactNode;
  insetsBottom: number;
  testID: string;
  className: string;
}) => (
  <View
    testID={testID}
    accessibilityRole="dialog"
    accessibilityViewIsModal
    className={cx(
      'relative flex w-full shrink-0 flex-col gap-14 rounded-t-panel border border-line bg-composer pt-10 ps-16 pe-16',
      className,
    )}
    style={{ paddingBottom: insetsBottom + ABOVE_HOME }}
  >
    <View className="h-5 w-40 self-center rounded-full bg-fill-strong" />
    <View className="relative flex h-28 shrink-0 flex-row items-center">
      <Text numberOfLines={1} className="min-w-0 flex-1 text-h3 leading-120 text-ink">
        {title}
      </Text>
    </View>
    {children}
  </View>
);

/** Comes over the page from below on the phone, over a dim, and goes back down when pulled past a third of the way. */
export const Sheet = ({
  title,
  isOpen = true,
  onClose,
  children,
  withBackdrop = false,
  reader,
  testID = 'sheet',
  className = '',
}: SheetProps) => {
  const insets = useSafeAreaInsets();
  const { isShown, pan, sheetStyle, dimStyle, dismiss } = useSheetMotion(isOpen, onClose);
  if (!withBackdrop) {
    return (
      <SheetPanel title={title} insetsBottom={insets.bottom} testID={testID} className={className}>
        {children}
      </SheetPanel>
    );
  }
  if (!isShown) return null;
  return (
    <View testID="sheet-overlay" className="absolute inset-0 flex items-end">
      <Animated.View style={dimStyle} className="absolute inset-0 bg-scrim">
        <Pressable
          testID="sheet-dim"
          className="flex-1"
          accessibilityRole="button"
          accessibilityLabel={sayIn('close', reader)}
          onPress={dismiss}
        />
      </Animated.View>
      <Animated.View {...pan.panHandlers} style={sheetStyle} className="w-full">
        <SheetPanel title={title} insetsBottom={insets.bottom} testID={testID} className={className}>
          {children}
        </SheetPanel>
      </Animated.View>
    </View>
  );
};
