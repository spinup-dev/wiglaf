import { transition } from '@app/tokens';
import type { ComponentType } from 'react';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { DrawnMove } from '../../../contracts/protocol/drawn.ts';
import { Dialog } from './dialog.tsx';
import { COPY, noop, PHONE_BUTTON_CLASS, PHONE_DANGER_CLASS } from './drawn-data.ts';
import {
  LIMIT_FULL_AT,
  LimitScene,
  playLimit,
  playRows,
  ROW_ADDED_AT,
  ROWS_SETTLED_AT,
  RowsScene,
} from './drawn-limit.tsx';
import { PhoneButton } from './drawn-parts.tsx';
import { useDriven } from './driven.ts';
import { STILL, timingOf } from './motion.ts';
import { Row } from './row.tsx';
import { Skeleton } from './skeleton.tsx';
import { type ToastEntry, ToastStack } from './toast.tsx';

// ---- MOVE-dialog-F25 ----
let setDialogOpen: (open: boolean) => void = () => undefined;

const DialogScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    setDialogOpen = setIsOpen;
  }, []);
  return (
    <View className="relative flex h-full w-full flex-row items-center justify-center">
      <Dialog
        title={COPY.dialogTitle}
        isOpen={isOpen}
        withBackdrop
        onClose={() => setIsOpen(false)}
        actions={
          <>
            <PhoneButton
              label={COPY.keepIt}
              className={PHONE_BUTTON_CLASS}
              textClass="text-ui font-semibold text-ink"
            />
            <PhoneButton label={COPY.del} className={PHONE_DANGER_CLASS} textClass="text-ui font-semibold text-bad" />
          </>
        }
      >
        <Text className="text-body leading-150 text-ink-soft">{COPY.dialogBody}</Text>
      </Dialog>
    </View>
  );
};

// ---- MOVE-toast-F25 ----
let setToasts: (items: ToastEntry[]) => void = () => undefined;
const FIRST_TOAST: ToastEntry = {
  id: 'first',
  moveName: 'first',
  text: COPY.toastSaved,
  className: 'w-358',
};
const SECOND_TOAST: ToastEntry = {
  id: 'second',
  moveName: 'second',
  text: COPY.toastDeleted,
  undoLabel: COPY.undo,
  onUndo: noop,
  className: 'w-358',
};

const ToastScene = () => {
  const [items, setItems] = useState<ToastEntry[]>([]);
  useEffect(() => {
    setToasts = setItems;
  }, []);
  return (
    <View className="relative flex h-full w-full flex-row items-end justify-center pb-20">
      <ToastStack items={items} />
    </View>
  );
};

// ---- MOVE-waiting-F25 ----
type WaitPhase = 'idle' | 'up' | 'down' | 'again' | 'real';
const WAIT_UP = transition('waiting', 'grey', 'opacity', 0);
const WAIT_DOWN = transition('waiting', 'grey', 'opacity', 1);
const WAIT_AGAIN = transition('waiting', 'grey', 'opacity', 2);
const WAIT_OUT = transition('waiting', 'grey', 'opacity', 3);
const WAIT_REAL = transition('waiting', 'real', 'opacity', 1);
const WAIT_FROM = Number(WAIT_UP.from);
const WAIT_UP_MOVE = timingOf(WAIT_UP);
const WAIT_DOWN_MOVE = timingOf(WAIT_DOWN, WAIT_DOWN.delay);
const WAIT_AGAIN_MOVE = timingOf(WAIT_AGAIN, WAIT_AGAIN.delay);
const WAIT_OUT_MOVE = timingOf(WAIT_OUT, WAIT_OUT.delay);
const WAIT_REAL_MOVE = timingOf(WAIT_REAL, WAIT_REAL.delay);

const WAIT_SPEC = {
  idle: { opacity: WAIT_FROM, move: STILL },
  up: { opacity: Number(WAIT_UP.to), move: WAIT_UP_MOVE },
  down: { opacity: Number(WAIT_DOWN.to), move: WAIT_DOWN_MOVE },
  again: { opacity: Number(WAIT_AGAIN.to), move: WAIT_AGAIN_MOVE },
  real: { opacity: 0, move: WAIT_OUT_MOVE },
} as const;

let setWaitPhase: (phase: WaitPhase) => void = () => undefined;

const WaitReal = () => (
  <View className="relative flex flex-col">
    <Row title={COPY.rowTitle} sub={COPY.rowSub} />
    <Row title={COPY.waitTitle} sub={COPY.waitSub} />
    <Row
      title={COPY.smallRowTitle}
      end={<Text className="text-small leading-140 text-ink-quiet">{COPY.waitEnd}</Text>}
    />
  </View>
);

const WaitingScene = () => {
  const [phase, setPhase] = useState<WaitPhase>('idle');
  useEffect(() => {
    setWaitPhase = setPhase;
  }, []);
  const spec = WAIT_SPEC[phase];
  const greyOpacity = useDriven(spec.opacity, spec.move, WAIT_FROM);
  const realOpacity = useDriven(phase === 'real' ? 1 : 0, phase === 'real' ? WAIT_REAL_MOVE : STILL, 0);
  const greyStyle = useAnimatedStyle(() => ({ opacity: greyOpacity.value }));
  const realStyle = useAnimatedStyle(() => ({ opacity: realOpacity.value }));
  return (
    <View className="relative flex h-full w-full flex-row items-center justify-center p-20">
      <View className="relative flex w-390 shrink-0 flex-col">
        <Animated.View testID="grey" style={greyStyle}>
          <Skeleton shape="rows" delayMs={0} isStill className="w-390" />
        </Animated.View>
        <Animated.View testID="real" style={realStyle} className="absolute inset-0 flex flex-col">
          <WaitReal />
        </Animated.View>
      </View>
    </View>
  );
};

export const surfaceMoves: Record<string, DrawnMove<ComponentType>> = {
  dialog: {
    Scene: DialogScene,
    play: [
      { at: 0, run: () => setDialogOpen(true) },
      { at: 1000, run: () => setDialogOpen(false) },
    ],
  },
  toast: {
    Scene: ToastScene,
    play: [
      { at: 0, run: () => setToasts([FIRST_TOAST]) },
      { at: 1000, run: () => setToasts([FIRST_TOAST, SECOND_TOAST]) },
      { at: 2000, run: () => setToasts([SECOND_TOAST]) },
    ],
  },
  waiting: {
    Scene: WaitingScene,
    play: [
      { at: 0, run: () => setWaitPhase('up') },
      { at: WAIT_DOWN.delay, run: () => setWaitPhase('down') },
      { at: WAIT_AGAIN.delay, run: () => setWaitPhase('again') },
      { at: WAIT_OUT.delay, run: () => setWaitPhase('real') },
    ],
  },
  rows: {
    Scene: RowsScene,
    play: [
      { at: 0, run: () => playRows('removed') },
      { at: ROW_ADDED_AT, run: () => playRows('added') },
      { at: ROWS_SETTLED_AT, run: () => playRows('settled') },
    ],
  },
  limit: {
    Scene: LimitScene,
    play: [
      { at: 0, run: () => playLimit('near') },
      { at: LIMIT_FULL_AT, run: () => playLimit('full') },
    ],
  },
};
