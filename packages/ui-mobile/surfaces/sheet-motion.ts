import { movements, transition } from '@app/tokens';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder } from 'react-native';
import {
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { timingOf } from './motion.ts';

const FROM_Y = Number(transition('phoneSheet', 'sheet', 'y', 0).from);
const DRAG_FULL = Number(transition('phoneSheet', 'sheet', 'y', 1).to);
const OPEN_Y = timingOf(transition('phoneSheet', 'sheet', 'y', 0));
const CLOSE_Y = timingOf(transition('phoneSheet', 'sheet', 'y', 2));
const DIM_IN = timingOf(transition('phoneSheet', 'dim', 'opacity', 0));
const DIM_OUT = timingOf(transition('phoneSheet', 'dim', 'opacity', 1));
const DIM_FADE = 1 - Number(transition('phoneSheet', 'dim', 'opacity', 1).to);
const FINGER = movements.phoneSheet.finger;
const LEAVES_PAST = FINGER?.leavesPast ?? 0;
const LEAVES_AT = FINGER?.leavesAt ?? 0;
const AGAINST = FINGER?.against ?? 0;
const DRAG_START = 4;

type SheetValues = { y: SharedValue<number>; dim: SharedValue<number> };

const rise = ({ y, dim }: SheetValues, reduceMotion: boolean) => {
  y.value = reduceMotion ? 0 : withTiming(0, OPEN_Y);
  dim.value = reduceMotion ? 1 : withTiming(1, DIM_IN);
};

const fall = ({ y, dim }: SheetValues, reduceMotion: boolean, done: () => void) => {
  if (reduceMotion) {
    y.value = FROM_Y;
    dim.value = 0;
    done();
    return;
  }
  y.value = withTiming(FROM_Y, CLOSE_Y, (finished) => {
    if (finished) runOnJS(done)();
  });
  dim.value = withTiming(0, DIM_OUT);
};

const pull = ({ y, dim }: SheetValues, dy: number) => {
  const pulled = dy >= 0 ? dy : dy * AGAINST;
  y.value = pulled;
  const travel = Math.min(1, Math.max(0, pulled / DRAG_FULL));
  dim.value = 1 - travel * DIM_FADE;
};

const leaves = (dy: number, vy: number): boolean => dy > FROM_Y * LEAVES_PAST || vy * 1000 > LEAVES_AT;

/** The pull, the fade of the page behind, and the leave of the sheet: from the phone-sheet movement. */
export const useSheetMotion = (isOpen: boolean, onClose: () => void) => {
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(isOpen ? 0 : FROM_Y);
  const dim = useSharedValue(isOpen ? 1 : 0);
  const [isShown, setShown] = useState(isOpen);
  const leaveRef = useRef(onClose);
  leaveRef.current = onClose;

  const finishClose = useCallback(() => {
    setShown(false);
    leaveRef.current();
  }, []);

  const animateTo = useCallback(
    (toOpen: boolean) => {
      if (toOpen) {
        setShown(true);
        rise({ y, dim }, reduceMotion);
        return;
      }
      fall({ y, dim }, reduceMotion, finishClose);
    },
    [dim, finishClose, reduceMotion, y],
  );

  useEffect(() => {
    animateTo(isOpen);
  }, [animateTo, isOpen]);

  const settleRef = useRef<() => void>(() => undefined);
  settleRef.current = () => animateTo(true);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > DRAG_START,
        onPanResponderMove: (_event, gesture) => pull({ y, dim }, gesture.dy),
        onPanResponderRelease: (_event, gesture) => {
          if (leaves(gesture.dy, gesture.vy)) leaveRef.current();
          else settleRef.current();
        },
      }),
    [dim, y],
  );

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));

  return { isShown, pan, sheetStyle, dimStyle, dismiss: () => animateTo(false) };
};
