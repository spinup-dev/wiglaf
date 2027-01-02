import { transition } from '@app/tokens';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { cx } from './classes.ts';
import { timingOf } from './motion.ts';

export type DialogProps = {
  title: string;
  isOpen?: boolean;
  /** Covers the page with a dim and traps what is pressed until it closes. */
  withBackdrop?: boolean;
  children?: ReactNode;
  actions: ReactNode;
  onClose: () => void;
  className?: string;
};

const DIM_IN = timingOf(transition('dialog', 'dim', 'opacity', 0));
const DIM_OUT = timingOf(transition('dialog', 'dim', 'opacity', 1));
const WIN_IN = timingOf(transition('dialog', 'window', 'opacity', 0));
const WIN_OUT = timingOf(transition('dialog', 'window', 'opacity', 1));
const WIN_SCALE = timingOf(transition('dialog', 'window', 'scale', 0));
const SCALE_FROM = Number(transition('dialog', 'window', 'scale', 0).from);

const DialogBox = ({
  title,
  children,
  actions,
  className,
}: {
  title: string;
  children?: ReactNode;
  actions: ReactNode;
  className: string;
}) => (
  <View
    testID="dialog"
    accessibilityViewIsModal
    className={cx(
      'relative flex w-358 shrink-0 flex-col gap-8 overflow-hidden rounded-panel border border-line bg-panel p-20 shadow-lift',
      className,
    )}
  >
    <Text accessibilityRole="header" className="text-h3 leading-120 text-ink">
      {title}
    </Text>
    {children}
    <View className="relative flex shrink-0 flex-row justify-end gap-8 pt-10">{actions}</View>
  </View>
);

type MotionValues = {
  dimOp: SharedValue<number>;
  winOp: SharedValue<number>;
  winScale: SharedValue<number>;
};

const openValues = ({ dimOp, winOp, winScale }: MotionValues, reduceMotion: boolean) => {
  winScale.value = reduceMotion ? 1 : SCALE_FROM;
  dimOp.value = reduceMotion ? 1 : withTiming(1, DIM_IN);
  winOp.value = reduceMotion ? 1 : withTiming(1, WIN_IN);
  if (!reduceMotion) winScale.value = withTiming(1, WIN_SCALE);
};

const closeValues = ({ dimOp, winOp, winScale }: MotionValues, reduceMotion: boolean, done: () => void) => {
  dimOp.value = reduceMotion ? 0 : withTiming(0, DIM_OUT);
  winScale.value = reduceMotion ? SCALE_FROM : winScale.value;
  if (reduceMotion) {
    winOp.value = 0;
    done();
    return;
  }
  winOp.value = withTiming(0, WIN_OUT, (finished) => {
    if (finished) runOnJS(done)();
  });
};

const useDialogMotion = (isOpen: boolean) => {
  const reduceMotion = useReducedMotion();
  const dimOp = useSharedValue(isOpen ? 1 : 0);
  const winOp = useSharedValue(isOpen ? 1 : 0);
  const winScale = useSharedValue(isOpen ? 1 : SCALE_FROM);
  const [isShown, setShown] = useState(isOpen);
  const setGone = useCallback(() => setShown(false), []);

  useEffect(() => {
    if (isOpen) {
      setShown(true);
      openValues({ dimOp, winOp, winScale }, reduceMotion);
      return;
    }
    if (isShown) closeValues({ dimOp, winOp, winScale }, reduceMotion, setGone);
  }, [dimOp, isOpen, isShown, reduceMotion, setGone, winOp, winScale]);

  const dimStyle = useAnimatedStyle(() => ({ opacity: dimOp.value }));
  const winStyle = useAnimatedStyle(() => ({ opacity: winOp.value, transform: [{ scale: winScale.value }] }));
  return { isShown, dimStyle, winStyle };
};

/** A small window for one thing. Never for your yes to an act. */
export const Dialog = ({
  title,
  isOpen = true,
  withBackdrop = false,
  children,
  actions,
  onClose,
  className = '',
}: DialogProps) => {
  const { isShown, dimStyle, winStyle } = useDialogMotion(isOpen);
  if (!withBackdrop) {
    if (!isOpen) return null;
    return (
      <DialogBox title={title} actions={actions} className={className}>
        {children}
      </DialogBox>
    );
  }
  if (!isShown) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View className="relative flex flex-1 flex-row items-center justify-center">
        <Animated.View testID="dim" style={dimStyle} className="absolute inset-0 bg-scrim">
          <Pressable testID="dialog-dim" className="flex-1" accessibilityRole="button" onPress={onClose} />
        </Animated.View>
        <Animated.View testID="window" style={winStyle} className="relative flex shrink-0">
          <DialogBox title={title} actions={actions} className={className}>
            {children}
          </DialogBox>
        </Animated.View>
      </View>
    </Modal>
  );
};
