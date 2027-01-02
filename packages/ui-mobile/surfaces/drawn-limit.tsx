import { themes, transition } from '@app/tokens';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { WithTimingConfig } from 'react-native-reanimated';
import Animated, { interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { COPY, formatLimitSum } from './drawn-data.ts';
import { useDriven } from './driven.ts';
import { STILL, timingOf } from './motion.ts';
import { Row } from './row.tsx';

const SKY = themes.light.sky;
const AMBER = themes.light.amber;
const WHOLE = 100;

const rowsAt = (part: string, prop: string, nth: number) => transition('rows', part, prop, nth);

// ---- MOVE-rows-F25 ----
type RowStep = 'init' | 'removed' | 'added' | 'settled';
const addedAt = rowsAt('row0', 'y', 1).delay;
const rowOneTop = Number(rowsAt('row1', 'y', 0).from);
const rowTwoStart = Number(rowsAt('row2', 'y', 0).from);
const rowTwoEnd = Number(rowsAt('row2', 'y', 1).to);
const fadeRowOne = timingOf(rowsAt('row1', 'opacity', 0));
const liftRowTwo = timingOf(rowsAt('row2', 'y', 0));
const dropRowZero = timingOf(rowsAt('row0', 'y', 1), addedAt);
const dropRowTwo = timingOf(rowsAt('row2', 'y', 1), addedAt);
const enterRowThree = timingOf(rowsAt('row3', 'opacity', 1), addedAt);
const tintIn = timingOf(rowsAt('tint3', 'opacity', 1), addedAt);
const settledAt = rowsAt('tint3', 'opacity', 2).delay;
const tintOut = timingOf(rowsAt('tint3', 'opacity', 2), settledAt);

const ROW_TWO = {
  init: { y: rowTwoStart, move: STILL },
  removed: { y: Number(rowsAt('row2', 'y', 0).to), move: liftRowTwo },
  added: { y: rowTwoEnd, move: dropRowTwo },
  settled: { y: rowTwoEnd, move: STILL },
} as const;

const TINT_THREE = {
  init: { opacity: 0, move: STILL },
  removed: { opacity: 0, move: STILL },
  added: { opacity: 1, move: tintIn },
  settled: { opacity: 0, move: tintOut },
} as const;

const ROW_BOX = 'absolute start-0 end-0 top-0 flex flex-row';
const TINT_BOX = 'absolute inset-0 rounded-chip bg-sky-wash';

let chooseRowStep: (step: RowStep) => void = () => undefined;

const RowsBody = ({ step }: { step: RowStep }) => {
  const isLowered = step === 'added' || step === 'settled';
  const zeroY = useDriven(isLowered ? Number(rowsAt('row0', 'y', 1).to) : 0, step === 'added' ? dropRowZero : STILL, 0);
  const oneOpacity = useDriven(step === 'init' ? 1 : 0, step === 'removed' ? fadeRowOne : STILL, 1);
  const twoY = useDriven(ROW_TWO[step].y, ROW_TWO[step].move, rowTwoStart);
  const threeOpacity = useDriven(isLowered ? 1 : 0, step === 'added' ? enterRowThree : STILL, 0);
  const tintThreeOpacity = useDriven(TINT_THREE[step].opacity, TINT_THREE[step].move, 0);
  const zeroStyle = useAnimatedStyle(() => ({ transform: [{ translateY: zeroY.value }] }));
  const oneStyle = useAnimatedStyle(() => ({ opacity: oneOpacity.value, transform: [{ translateY: rowOneTop }] }));
  const twoStyle = useAnimatedStyle(() => ({ transform: [{ translateY: twoY.value }] }));
  const threeStyle = useAnimatedStyle(() => ({ opacity: threeOpacity.value }));
  const tintThreeStyle = useAnimatedStyle(() => ({ opacity: tintThreeOpacity.value }));
  return (
    <View className="relative h-full w-full">
      <View className="relative w-420">
        <Animated.View testID="row0" style={zeroStyle} className={ROW_BOX}>
          <View testID="tint0" className={TINT_BOX} />
          <Row title={COPY.smallRowTitle} sub={COPY.waitEnd} />
        </Animated.View>
        <Animated.View testID="row1" style={oneStyle} className={ROW_BOX}>
          <View testID="tint1" className={TINT_BOX} />
          <Row title={COPY.row1Title} sub={COPY.row1Sub} />
        </Animated.View>
        <Animated.View testID="row2" style={twoStyle} className={ROW_BOX}>
          <View testID="tint2" className={TINT_BOX} />
          <Row title={COPY.waitTitle} sub={COPY.row2Sub} />
        </Animated.View>
        <Animated.View testID="row3" style={threeStyle} className={ROW_BOX}>
          <Animated.View testID="tint3" style={tintThreeStyle} className={TINT_BOX} />
          <Row title={COPY.row3Title} sub={COPY.row3Sub} />
        </Animated.View>
      </View>
    </View>
  );
};

export const RowsScene = () => {
  const [step, setStep] = useState<RowStep>('init');
  useEffect(() => {
    chooseRowStep = setStep;
  }, []);
  return <RowsBody step={step} />;
};

export const startRows = (step: RowStep) => chooseRowStep(step);
export const ROWS_ADDED_DELAY = addedAt;
export const ROWS_SETTLED_DELAY = settledAt;

// ---- MOVE-limit-F25 ----
const limitAt = (part: string, prop: string, nth: number) => transition('limit', part, prop, nth);
type LimitPhase = 'start' | 'near' | 'full';

const barNear = limitAt('bar', 'sx', 0);
const barFull = limitAt('bar', 'sx', 1);
const barTint = limitAt('bar', 'fill', 0);
const sumNear = limitAt('sum', 'text', 0);
const sumFull = limitAt('sum', 'text', 1);
const sayZeroOut = limitAt('say0', 'opacity', 0);
const sayOneIn = limitAt('say1', 'opacity', 0);
const sayOneOut = limitAt('say1', 'opacity', 1);
const sayTwoIn = limitAt('say2', 'opacity', 0);

const barNearMove = timingOf(barNear);
const barFullMove = timingOf(barFull, barFull.delay);
const barTintMove = timingOf(barTint);
const sumNearMove = timingOf(sumNear);
const sumFullMove = timingOf(sumFull, sumFull.delay);
const sayZeroOutMove = timingOf(sayZeroOut);
const sayOneInMove = timingOf(sayOneIn);
const sayOneOutMove = timingOf(sayOneOut, barFull.delay);
const sayTwoInMove = timingOf(sayTwoIn, barFull.delay);

type LimitLook = {
  scale: number;
  scaleMove: WithTimingConfig;
  amber: number;
  amberMove: WithTimingConfig;
  amount: number;
  amountMove: WithTimingConfig;
  line0: number;
  line0Move: WithTimingConfig;
  line1: number;
  line1Move: WithTimingConfig;
  line2: number;
  line2Move: WithTimingConfig;
};

const LIMIT_AT: Record<LimitPhase, LimitLook> = {
  start: {
    scale: Number(barNear.from),
    scaleMove: STILL,
    amber: 0,
    amberMove: STILL,
    amount: Number(sumNear.from),
    amountMove: STILL,
    line0: 1,
    line0Move: STILL,
    line1: 0,
    line1Move: STILL,
    line2: 0,
    line2Move: STILL,
  },
  near: {
    scale: Number(barNear.to),
    scaleMove: barNearMove,
    amber: WHOLE,
    amberMove: barTintMove,
    amount: Number(sumNear.to),
    amountMove: sumNearMove,
    line0: 0,
    line0Move: sayZeroOutMove,
    line1: 1,
    line1Move: sayOneInMove,
    line2: 0,
    line2Move: STILL,
  },
  full: {
    scale: Number(barFull.to),
    scaleMove: barFullMove,
    amber: WHOLE,
    amberMove: STILL,
    amount: Number(sumFull.to),
    amountMove: sumFullMove,
    line0: 0,
    line0Move: STILL,
    line1: 0,
    line1Move: sayOneOutMove,
    line2: 1,
    line2Move: sayTwoInMove,
  },
};

let chooseLimitPhase: (phase: LimitPhase) => void = () => undefined;

const LimitBody = ({ phase }: { phase: LimitPhase }) => {
  const look = LIMIT_AT[phase];
  const barScale = useDriven(look.scale, look.scaleMove, Number(barNear.from));
  const amberPct = useDriven(look.amber, look.amberMove, 0);
  const sumValue = useDriven(look.amount, look.amountMove, Number(sumNear.from));
  const say0 = useDriven(look.line0, look.line0Move, 1);
  const say1 = useDriven(look.line1, look.line1Move, 0);
  const say2 = useDriven(look.line2, look.line2Move, 0);
  const [sumText, setSumText] = useState(() => formatLimitSum(Number(sumNear.from)));

  useAnimatedReaction(
    () => sumValue.value,
    (now) => {
      runOnJS(setSumText)(formatLimitSum(now));
    },
    [],
  );

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: barScale.value }],
    backgroundColor: interpolateColor(amberPct.value, [0, WHOLE], [SKY, AMBER]),
    transformOrigin: 'left',
  }));
  const say0Style = useAnimatedStyle(() => ({ opacity: say0.value }));
  const say1Style = useAnimatedStyle(() => ({ opacity: say1.value }));
  const say2Style = useAnimatedStyle(() => ({ opacity: say2.value }));

  return (
    <View className="relative flex h-full w-full flex-row items-center justify-center p-20">
      <View className="relative flex w-358 shrink-0 flex-col gap-9 rounded-tile bg-fill p-14">
        <View className="relative flex shrink-0 flex-row justify-between">
          <Text className="text-small leading-140 text-ink-quiet">{COPY.spentMotionLabel}</Text>
          <Text testID="sum" className="font-mono text-small font-medium leading-140 text-ink">
            {sumText}
          </Text>
        </View>
        <View className="relative flex h-5 w-full shrink-0 flex-row overflow-hidden rounded-full bg-fill-strong">
          <Animated.View testID="bar" style={barStyle} className="h-5 w-full rounded-full" />
        </View>
        <View className="relative h-20">
          <Animated.Text
            testID="say0"
            style={say0Style}
            className="absolute start-0 end-0 top-0 text-small leading-140 text-ink-quiet"
          >
            {COPY.limitSay0}
          </Animated.Text>
          <Animated.Text
            testID="say1"
            style={say1Style}
            className="absolute start-0 end-0 top-0 text-small leading-140 text-amber-text"
          >
            {COPY.limitSay1}
          </Animated.Text>
          <Animated.Text
            testID="say2"
            style={say2Style}
            className="absolute start-0 end-0 top-0 text-small font-semibold leading-140 text-ink"
          >
            {COPY.limitSay2}
          </Animated.Text>
        </View>
      </View>
    </View>
  );
};

export const LimitScene = () => {
  const [phase, setPhase] = useState<LimitPhase>('start');
  useEffect(() => {
    chooseLimitPhase = setPhase;
  }, []);
  return <LimitBody phase={phase} />;
};

export const startLimit = (phase: LimitPhase) => chooseLimitPhase(phase);
export const LIMIT_FULL_DELAY = barFull.delay;
