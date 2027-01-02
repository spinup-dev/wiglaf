import { themes, transition } from '@app/tokens';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { COPY, formatLimitSum } from './drawn-data.ts';
import { useDriven } from './driven.ts';
import { STILL, timingOf } from './motion.ts';
import { Row } from './row.tsx';

const SKY = themes.light.sky;
const AMBER = themes.light.amber;
const WHOLE = 100;

// ---- MOVE-rows-F25 ----
type RowStep = 'init' | 'removed' | 'added' | 'settled';
const ROW1_Y = Number(transition('rows', 'row1', 'y', 0).from);
const ROW1_OUT = transition('rows', 'row1', 'opacity', 0);
const ROW2_UP = transition('rows', 'row2', 'y', 0);
const ROW0_DOWN = transition('rows', 'row0', 'y', 1);
const ROW2_DOWN = transition('rows', 'row2', 'y', 1);
const ROW3_IN = transition('rows', 'row3', 'opacity', 1);
const TINT3_IN = transition('rows', 'tint3', 'opacity', 1);
const TINT3_OUT = transition('rows', 'tint3', 'opacity', 2);
const ROW1_OUT_MOVE = timingOf(ROW1_OUT);
const ROW2_UP_MOVE = timingOf(ROW2_UP);
const ROW0_DOWN_MOVE = timingOf(ROW0_DOWN, ROW0_DOWN.delay);
const ROW2_DOWN_MOVE = timingOf(ROW2_DOWN, ROW2_DOWN.delay);
const ROW3_IN_MOVE = timingOf(ROW3_IN, ROW0_DOWN.delay);
const TINT3_IN_MOVE = timingOf(TINT3_IN, ROW0_DOWN.delay);
const TINT3_OUT_MOVE = timingOf(TINT3_OUT, TINT3_OUT.delay);

const ROW2_SPEC = {
  init: { y: Number(ROW2_UP.from), move: STILL },
  removed: { y: Number(ROW2_UP.to), move: ROW2_UP_MOVE },
  added: { y: Number(ROW2_DOWN.to), move: ROW2_DOWN_MOVE },
  settled: { y: Number(ROW2_DOWN.to), move: STILL },
} as const;
const TINT3_SPEC = {
  init: { opacity: 0, move: STILL },
  removed: { opacity: 0, move: STILL },
  added: { opacity: 1, move: TINT3_IN_MOVE },
  settled: { opacity: 0, move: TINT3_OUT_MOVE },
} as const;

const ROW_BOX = 'absolute start-0 end-0 top-0 flex flex-row';
const TINT_BOX = 'absolute inset-0 rounded-chip bg-sky-wash';

let setRowStep: (step: RowStep) => void = () => undefined;

const RowsBody = ({ step }: { step: RowStep }) => {
  const isDown = step === 'added' || step === 'settled';
  const row0Y = useDriven(isDown ? Number(ROW0_DOWN.to) : 0, step === 'added' ? ROW0_DOWN_MOVE : STILL, 0);
  const row1Opacity = useDriven(step === 'init' ? 1 : 0, step === 'removed' ? ROW1_OUT_MOVE : STILL, 1);
  const row2Y = useDriven(ROW2_SPEC[step].y, ROW2_SPEC[step].move, Number(ROW2_UP.from));
  const row3Opacity = useDriven(isDown ? 1 : 0, step === 'added' ? ROW3_IN_MOVE : STILL, 0);
  const tint3Opacity = useDriven(TINT3_SPEC[step].opacity, TINT3_SPEC[step].move, 0);
  const row0Style = useAnimatedStyle(() => ({ transform: [{ translateY: row0Y.value }] }));
  const row1Style = useAnimatedStyle(() => ({ opacity: row1Opacity.value, transform: [{ translateY: ROW1_Y }] }));
  const row2Style = useAnimatedStyle(() => ({ transform: [{ translateY: row2Y.value }] }));
  const row3Style = useAnimatedStyle(() => ({ opacity: row3Opacity.value }));
  const tint3Style = useAnimatedStyle(() => ({ opacity: tint3Opacity.value }));
  return (
    <View className="relative h-full w-full">
      <View className="relative w-420">
        <Animated.View testID="row0" style={row0Style} className={ROW_BOX}>
          <View testID="tint0" className={TINT_BOX} />
          <Row title={COPY.smallRowTitle} sub={COPY.waitEnd} />
        </Animated.View>
        <Animated.View testID="row1" style={row1Style} className={ROW_BOX}>
          <View testID="tint1" className={TINT_BOX} />
          <Row title={COPY.row1Title} sub={COPY.row1Sub} />
        </Animated.View>
        <Animated.View testID="row2" style={row2Style} className={ROW_BOX}>
          <View testID="tint2" className={TINT_BOX} />
          <Row title={COPY.waitTitle} sub={COPY.row2Sub} />
        </Animated.View>
        <Animated.View testID="row3" style={row3Style} className={ROW_BOX}>
          <Animated.View testID="tint3" style={tint3Style} className={TINT_BOX} />
          <Row title={COPY.row3Title} sub={COPY.row3Sub} />
        </Animated.View>
      </View>
    </View>
  );
};

export const RowsScene = () => {
  const [step, setStep] = useState<RowStep>('init');
  useEffect(() => {
    setRowStep = setStep;
  }, []);
  return <RowsBody step={step} />;
};

export const playRows = (step: RowStep) => setRowStep(step);
export const ROW_ADDED_AT = ROW0_DOWN.delay;
export const ROWS_SETTLED_AT = TINT3_OUT.delay;

// ---- MOVE-limit-F25 ----
type LimitPhase = 'start' | 'near' | 'full';
const BAR_NEAR = transition('limit', 'bar', 'sx', 0);
const BAR_FULL = transition('limit', 'bar', 'sx', 1);
const BAR_COLOR = transition('limit', 'bar', 'fill', 0);
const SUM_NEAR = transition('limit', 'sum', 'text', 0);
const SUM_FULL = transition('limit', 'sum', 'text', 1);
const SAY0_OUT = transition('limit', 'say0', 'opacity', 0);
const SAY1_IN = transition('limit', 'say1', 'opacity', 0);
const SAY1_OUT = transition('limit', 'say1', 'opacity', 1);
const SAY2_IN = transition('limit', 'say2', 'opacity', 0);
const BAR_NEAR_MOVE = timingOf(BAR_NEAR);
const BAR_FULL_MOVE = timingOf(BAR_FULL, BAR_FULL.delay);
const BAR_COLOR_MOVE = timingOf(BAR_COLOR);
const SUM_NEAR_MOVE = timingOf(SUM_NEAR);
const SUM_FULL_MOVE = timingOf(SUM_FULL, SUM_FULL.delay);
const SAY0_OUT_MOVE = timingOf(SAY0_OUT);
const SAY1_IN_MOVE = timingOf(SAY1_IN);
const SAY1_OUT_MOVE = timingOf(SAY1_OUT, BAR_FULL.delay);
const SAY2_IN_MOVE = timingOf(SAY2_IN, BAR_FULL.delay);

const LIMIT_SPEC = {
  start: {
    bar: Number(BAR_NEAR.from),
    barMove: STILL,
    sum: Number(SUM_NEAR.from),
    sumMove: STILL,
    amber: 0,
    amberMove: STILL,
    say0: 1,
    say0Move: STILL,
    say1: 0,
    say1Move: STILL,
    say2: 0,
    say2Move: STILL,
  },
  near: {
    bar: Number(BAR_NEAR.to),
    barMove: BAR_NEAR_MOVE,
    sum: Number(SUM_NEAR.to),
    sumMove: SUM_NEAR_MOVE,
    amber: WHOLE,
    amberMove: BAR_COLOR_MOVE,
    say0: 0,
    say0Move: SAY0_OUT_MOVE,
    say1: 1,
    say1Move: SAY1_IN_MOVE,
    say2: 0,
    say2Move: STILL,
  },
  full: {
    bar: Number(BAR_FULL.to),
    barMove: BAR_FULL_MOVE,
    sum: Number(SUM_FULL.to),
    sumMove: SUM_FULL_MOVE,
    amber: WHOLE,
    amberMove: STILL,
    say0: 0,
    say0Move: STILL,
    say1: 0,
    say1Move: SAY1_OUT_MOVE,
    say2: 1,
    say2Move: SAY2_IN_MOVE,
  },
} as const;

let setLimitPhase: (phase: LimitPhase) => void = () => undefined;

const LimitBody = ({ phase }: { phase: LimitPhase }) => {
  const spec = LIMIT_SPEC[phase];
  const barScale = useDriven(spec.bar, spec.barMove, Number(BAR_NEAR.from));
  const amberPct = useDriven(spec.amber, spec.amberMove, 0);
  const sumValue = useDriven(spec.sum, spec.sumMove, Number(SUM_NEAR.from));
  const say0 = useDriven(spec.say0, spec.say0Move, 1);
  const say1 = useDriven(spec.say1, spec.say1Move, 0);
  const say2 = useDriven(spec.say2, spec.say2Move, 0);
  const [sumText, setSumText] = useState(() => formatLimitSum(Number(SUM_NEAR.from)));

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
    setLimitPhase = setPhase;
  }, []);
  return <LimitBody phase={phase} />;
};

export const playLimit = (phase: LimitPhase) => setLimitPhase(phase);
export const LIMIT_FULL_AT = BAR_FULL.delay;
