import { transition } from '@app/tokens';
import type { ComponentType } from 'react';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { DrawnMove } from '../../../contracts/protocol/drawn.ts';
import { Dialog } from './dialog.tsx';
import { COPY, noop, PHONE_BUTTON_CLASS, PHONE_DANGER_CLASS } from './drawn-data.ts';
import {
  LIMIT_FULL_DELAY,
  LimitScene,
  ROWS_ADDED_DELAY,
  ROWS_SETTLED_DELAY,
  RowsScene,
  startLimit,
  startRows,
} from './drawn-limit.tsx';
import { PhoneButton } from './drawn-parts.tsx';
import { useDriven } from './driven.ts';
import { STILL, timingOf } from './motion.ts';
import { Row } from './row.tsx';
import { Skeleton } from './skeleton.tsx';
import { type ToastEntry, ToastStack } from './toast.tsx';

// ---- MOVE-dialog-F25 ----
let openDialog: (open: boolean) => void = () => undefined;

const DialogScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    openDialog = setIsOpen;
  }, []);
  const actions = (
    <>
      <PhoneButton label={COPY.keepIt} className={PHONE_BUTTON_CLASS} textClass="text-ui font-semibold text-ink" />
      <PhoneButton label={COPY.del} className={PHONE_DANGER_CLASS} textClass="text-ui font-semibold text-bad" />
    </>
  );
  return (
    <View className="relative flex h-full w-full flex-row items-center justify-center">
      <Dialog title={COPY.dialogTitle} isOpen={isOpen} withBackdrop onClose={() => setIsOpen(false)} actions={actions}>
        <Text className="text-body leading-150 text-ink-soft">{COPY.dialogBody}</Text>
      </Dialog>
    </View>
  );
};

// ---- MOVE-toast-F25 ----
let stackToasts: (items: ToastEntry[]) => void = () => undefined;
const SAVED_TOAST: ToastEntry = {
  id: 'first',
  moveName: 'first',
  text: COPY.toastSaved,
  className: 'w-358',
};
const DELETED_TOAST: ToastEntry = {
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
    stackToasts = setItems;
  }, []);
  return (
    <View className="relative flex h-full w-full flex-row items-end justify-center pb-20">
      <ToastStack items={items} />
    </View>
  );
};

// ---- MOVE-waiting-F25 ----
const waitFade = (nth: number) => transition('waiting', 'grey', 'opacity', nth);
type WaitPhase = 'idle' | 'up' | 'down' | 'again' | 'real';
const waitLighter = waitFade(0);
const waitDarker = waitFade(1);
const waitAgain = waitFade(2);
const waitOut = waitFade(3);
const waitReal = transition('waiting', 'real', 'opacity', 1);
const waitStart = Number(waitLighter.from);
const waitLighterMove = timingOf(waitLighter);
const waitDarkerMove = timingOf(waitDarker, waitDarker.delay);
const waitAgainMove = timingOf(waitAgain, waitAgain.delay);
const waitOutMove = timingOf(waitOut, waitOut.delay);
const waitRealMove = timingOf(waitReal, waitReal.delay);

const WAIT_LOOK = {
  idle: { opacity: waitStart, move: STILL },
  up: { opacity: Number(waitLighter.to), move: waitLighterMove },
  down: { opacity: Number(waitDarker.to), move: waitDarkerMove },
  again: { opacity: Number(waitAgain.to), move: waitAgainMove },
  real: { opacity: 0, move: waitOutMove },
} as const;

let showWaitPhase: (phase: WaitPhase) => void = () => undefined;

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

const WaitingBody = ({ phase }: { phase: WaitPhase }) => {
  const look = WAIT_LOOK[phase];
  const greyOpacity = useDriven(look.opacity, look.move, waitStart);
  const realOpacity = useDriven(phase === 'real' ? 1 : 0, phase === 'real' ? waitRealMove : STILL, 0);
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

const WaitingScene = () => {
  const [phase, setPhase] = useState<WaitPhase>('idle');
  useEffect(() => {
    showWaitPhase = setPhase;
  }, []);
  return <WaitingBody phase={phase} />;
};

export const phoneMoves: Record<string, DrawnMove<ComponentType>> = {
  dialog: {
    Scene: DialogScene,
    play: [
      { at: 0, run: () => openDialog(true) },
      { at: 1000, run: () => openDialog(false) },
    ],
  },
  toast: {
    Scene: ToastScene,
    play: [
      { at: 0, run: () => stackToasts([SAVED_TOAST]) },
      { at: 1000, run: () => stackToasts([SAVED_TOAST, DELETED_TOAST]) },
      { at: 2000, run: () => stackToasts([DELETED_TOAST]) },
    ],
  },
  waiting: {
    Scene: WaitingScene,
    play: [
      { at: 0, run: () => showWaitPhase('up') },
      { at: waitDarker.delay, run: () => showWaitPhase('down') },
      { at: waitAgain.delay, run: () => showWaitPhase('again') },
      { at: waitOut.delay, run: () => showWaitPhase('real') },
    ],
  },
  rows: {
    Scene: RowsScene,
    play: [
      { at: 0, run: () => startRows('removed') },
      { at: ROWS_ADDED_DELAY, run: () => startRows('added') },
      { at: ROWS_SETTLED_DELAY, run: () => startRows('settled') },
    ],
  },
  limit: {
    Scene: LimitScene,
    play: [
      { at: 0, run: () => startLimit('near') },
      { at: LIMIT_FULL_DELAY, run: () => startLimit('full') },
    ],
  },
};
