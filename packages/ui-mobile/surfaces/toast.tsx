import type { Reader } from '@app/i18n';
import { transition } from '@app/tokens';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { cx } from './classes.ts';
import { Icon, type IconName } from './icon.tsx';
import { timingOf } from './motion.ts';
import { say } from './words.ts';

/** How long a toast stays, from design/parts.json: five seconds, and eight with Undo. */
const STAY_SECONDS = 5;
const STAY_UNDO_SECONDS = 8;
const MS = 1000;
const DEFAULT_STAY = STAY_SECONDS * MS;
const UNDO_STAY = STAY_UNDO_SECONDS * MS;

export type ToastProps = {
  text: string;
  icon?: IconName;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss?: () => void;
  durationMs?: number;
  reader?: Reader;
  testID?: string;
  className?: string;
};

/** One line that says what just happened, with Undo where there is one. */
export const Toast = ({
  text,
  icon,
  undoLabel,
  onUndo,
  onDismiss,
  durationMs,
  reader,
  testID = 'toast',
  className = '',
}: ToastProps) => {
  const [isPaused, setPaused] = useState(false);
  const hasUndo = Boolean(onUndo);
  const stay = durationMs ?? (hasUndo ? UNDO_STAY : DEFAULT_STAY);

  useEffect(() => {
    if (!onDismiss || isPaused || stay <= 0) return undefined;
    const timer = setTimeout(onDismiss, stay);
    return () => clearTimeout(timer);
  }, [isPaused, onDismiss, stay]);

  const padding = hasUndo ? 'pe-6 ps-14' : 'px-14';
  const shownIcon: IconName = icon ?? (hasUndo ? 'trash' : 'check');
  const undoButton = hasUndo ? (
    <Pressable
      testID="toast-undo"
      accessibilityRole="button"
      onPress={onUndo}
      className="relative flex h-38 shrink-0 flex-row items-center justify-center gap-7 rounded-button bg-fill-strong px-14 active:bg-fill-hover focus-ring"
    >
      <Text className="text-ui font-semibold text-ink">{undoLabel ?? say('undo', reader)}</Text>
    </Pressable>
  ) : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPressIn={() => setPaused(true)}
      onPressOut={() => setPaused(false)}
      onHoverIn={() => setPaused(true)}
      onHoverOut={() => setPaused(false)}
      className={cx(
        'relative flex h-48 shrink-0 flex-row items-center gap-10 overflow-hidden rounded-panel border border-line bg-panel shadow-lift',
        padding,
        className,
      )}
    >
      <Icon name={shownIcon} size={16} ink={hasUndo ? '--color-ink-quiet' : '--color-mint-text'} />
      <Text numberOfLines={1} className="min-w-0 flex-1 text-ui leading-140 text-ink">
        {text}
      </Text>
      {undoButton}
    </Pressable>
  );
};

export type ToastEntry = ToastProps & { id: string; moveName?: string };

const Y_IN = transition('toast', 'first', 'y', 0);
const OP_IN = transition('toast', 'first', 'opacity', 0);
const PUSH = transition('toast', 'first', 'y', 1);
const OP_OUT = transition('toast', 'first', 'opacity', 1);
const IN_Y = timingOf(Y_IN);
const IN_OP = timingOf(OP_IN);
const PUSH_Y = timingOf(PUSH, PUSH.delay);
const OUT_OP = timingOf(OP_OUT, OP_OUT.delay);
const FROM_Y = Number(Y_IN.from);
const STEP_Y = Number(PUSH.to);

type TrackedToast = { entry: ToastEntry; isExiting: boolean; offset: number };

/** Keeps the toast that were shown, pushes the older ones up, and adds the new ones at the lower edge. */
const mergeSlots = (prev: readonly TrackedToast[], items: readonly ToastEntry[]): TrackedToast[] => {
  const wanted = new Set(items.map((entry) => entry.id));
  const lift = (at: number): number => (items.length - 1 - at) * STEP_Y;
  const kept: TrackedToast[] = prev.map((slot) => {
    if (!wanted.has(slot.entry.id)) return { ...slot, isExiting: true };
    const at = items.findIndex((entry) => entry.id === slot.entry.id);
    return { entry: slot.entry, isExiting: false, offset: lift(at) };
  });
  const fresh: TrackedToast[] = items
    .filter((entry) => !prev.some((slot) => slot.entry.id === entry.id))
    .map((entry) => ({ entry, isExiting: false, offset: lift(items.indexOf(entry)) }));
  return [...kept, ...fresh];
};

type ToastValues = { y: SharedValue<number>; opacity: SharedValue<number> };

const runSlot = (slot: TrackedToast, reduceMotion: boolean, values: ToastValues, done: (id: string) => void) => {
  const { y, opacity } = values;
  const id = slot.entry.id;
  if (reduceMotion) {
    y.value = slot.offset;
    opacity.value = slot.isExiting ? 0 : 1;
    if (slot.isExiting) done(id);
    return;
  }
  if (slot.isExiting) {
    opacity.value = withTiming(0, OUT_OP, (finished) => {
      if (finished) runOnJS(done)(id);
    });
    return;
  }
  y.value = withTiming(slot.offset, slot.offset === 0 ? IN_Y : PUSH_Y);
  opacity.value = withTiming(1, IN_OP);
};

const ToastSlot = ({ slot, onDone }: { slot: TrackedToast; onDone: (id: string) => void }) => {
  const reduceMotion = useReducedMotion();
  const entry = slot.entry;
  const y = useSharedValue(FROM_Y);
  const opacity = useSharedValue(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    runSlot(slot, reduceMotion, { y, opacity }, (id) => doneRef.current(id));
  }, [opacity, reduceMotion, slot, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  return (
    <Animated.View testID={entry.moveName ?? entry.id} style={style} className="absolute bottom-0 flex shrink-0">
      <Toast {...entry} />
    </Animated.View>
  );
};

export type ToastStackProps = { items: readonly ToastEntry[]; className?: string };

/** Stacks toasts from the lower edge so each new one pushes older ones up. */
export const ToastStack = ({ items, className = '' }: ToastStackProps) => {
  const [shown, setShown] = useState<TrackedToast[]>(() => mergeSlots([], items));
  useEffect(() => {
    setShown((prev) => mergeSlots(prev, items));
  }, [items]);
  const dismiss = (id: string) => setShown((prev) => prev.filter((slot) => slot.entry.id !== id));
  return (
    <View className={cx('relative flex h-full w-full shrink-0 items-end justify-center', className)}>
      {shown.map((slot) => (
        <ToastSlot key={slot.entry.id} slot={slot} onDone={dismiss} />
      ))}
    </View>
  );
};
