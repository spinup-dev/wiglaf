import { transition } from '@app/tokens';
import { motion, useTransform } from 'motion/react';
import { type ComponentType, useEffect, useState } from 'react';
import type { DrawnMove } from '../../../contracts/protocol/drawn.ts';
import { Dialog } from './dialog.tsx';
import { COPY, formatLimitSum, noop } from './drawn-data.ts';
import { FOCUS_RING } from './focus.ts';
import { ofMotion, useDriven } from './motion.ts';
import { Row } from './row.tsx';
import { Skeleton } from './skeleton.tsx';
import type { ToastEntry } from './toast-slots.ts';
import { ToastStack } from './toast-stack.tsx';

const STILL = { duration: 0 } as const;

// ---- MOVE-dialog-F23 ----
let setDialogOpen: (open: boolean) => void = () => undefined;
const DialogScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    setDialogOpen = setIsOpen;
  }, []);
  return (
    <div className="relative h-full w-full">
      <Dialog
        title={COPY.dialogTitle}
        isOpen={isOpen}
        withBackdrop
        onClose={() => setIsOpen(false)}
        actions={
          <>
            <button
              type="button"
              data-part="button"
              data-safe
              onClick={() => setIsOpen(false)}
              className={`relative flex h-36 shrink-0 items-center justify-center rounded-button bg-fill-strong px-14 text-ui font-semibold text-ink ${FOCUS_RING}`}
            >
              {COPY.keepIt}
            </button>
            <button
              type="button"
              data-part="button"
              onClick={() => setIsOpen(false)}
              className={`relative flex h-36 shrink-0 items-center justify-center rounded-button bg-bad-fill px-14 text-ui font-semibold text-bad ${FOCUS_RING}`}
            >
              {COPY.del}
            </button>
          </>
        }
      >
        <p className="m-0 text-body leading-150 text-ink-soft">{COPY.dialogBody}</p>
      </Dialog>
    </div>
  );
};

// ---- MOVE-toast-F23 ----
let setToasts: (items: ToastEntry[]) => void = () => undefined;
const FIRST_TOAST: ToastEntry = { id: 'first', moveName: 'first', text: COPY.toastSaved };
const SECOND_TOAST: ToastEntry = {
  id: 'second',
  moveName: 'second',
  text: COPY.toastDeleted,
  undoLabel: COPY.undo,
  onUndo: noop,
};
const ToastScene = () => {
  const [items, setItems] = useState<ToastEntry[]>([]);
  useEffect(() => {
    setToasts = setItems;
  }, []);
  return (
    <div className="relative flex h-full w-full items-end justify-center pb-20">
      <ToastStack items={items} />
    </div>
  );
};

// ---- MOVE-waiting-F23 ----
type WaitPhase = 'idle' | 'up' | 'down' | 'again' | 'real';
const WAIT_UP = transition('waiting', 'grey', 'opacity', 0);
const WAIT_DOWN = transition('waiting', 'grey', 'opacity', 1);
const WAIT_AGAIN = transition('waiting', 'grey', 'opacity', 2);
const WAIT_OUT = transition('waiting', 'grey', 'opacity', 3);
const WAIT_REAL = transition('waiting', 'real', 'opacity', 1);
const WAIT_FROM = Number(WAIT_UP.from);
const WAIT_SPEC = {
  idle: { opacity: WAIT_FROM, move: STILL },
  up: { opacity: Number(WAIT_UP.to), move: ofMotion(WAIT_UP) },
  down: { opacity: Number(WAIT_DOWN.to), move: ofMotion(WAIT_DOWN, WAIT_DOWN.delay) },
  again: { opacity: Number(WAIT_AGAIN.to), move: ofMotion(WAIT_AGAIN, WAIT_AGAIN.delay) },
  real: { opacity: 0, move: ofMotion(WAIT_OUT, WAIT_OUT.delay) },
} as const;
const WAIT_REAL_MOVE = ofMotion(WAIT_REAL, WAIT_REAL.delay);

let setWaitPhase: (phase: WaitPhase) => void = () => undefined;
const WaitingScene = () => {
  const [phase, setPhase] = useState<WaitPhase>('idle');
  useEffect(() => {
    setWaitPhase = setPhase;
  }, []);
  const spec = WAIT_SPEC[phase];
  const greyOpacity = useDriven(spec.opacity, spec.move, WAIT_FROM);
  const realOpacity = useDriven(phase === 'real' ? 1 : 0, phase === 'real' ? WAIT_REAL_MOVE : STILL, 0);

  return (
    <div className="relative flex h-full w-full items-center justify-center p-20">
      <div className="relative w-420">
        <motion.div data-move="grey" style={{ opacity: greyOpacity }}>
          <Skeleton shape="rows" delayMs={0} className="w-420 [animation:none]" />
        </motion.div>
        <motion.div data-move="real" style={{ opacity: realOpacity }} className="absolute inset-0 flex flex-col">
          <Row title={COPY.rowTitle} sub={COPY.rowSub} />
          <Row title={COPY.waitRow2Title} sub={COPY.waitRow2Sub} />
          <Row title={COPY.smallRowTitle} sub={COPY.waitRow3Sub} />
        </motion.div>
      </div>
    </div>
  );
};

// ---- MOVE-rows-F23 ----
type RowStep = 'init' | 'removed' | 'added' | 'settled';
const ROW1_OUT = transition('rows', 'row1', 'opacity', 0);
const ROW2_UP = transition('rows', 'row2', 'y', 0);
const ROW0_DOWN = transition('rows', 'row0', 'y', 1);
const ROW2_DOWN = transition('rows', 'row2', 'y', 1);
const ROW3_IN = transition('rows', 'row3', 'opacity', 1);
const TINT3_IN = transition('rows', 'tint3', 'opacity', 0);
const TINT3_OUT = transition('rows', 'tint3', 'opacity', 1);
const ROW_MOVES = {
  row1Out: ofMotion(ROW1_OUT),
  row2Up: ofMotion(ROW2_UP),
  row0Down: ofMotion(ROW0_DOWN, ROW0_DOWN.delay),
  row2Down: ofMotion(ROW2_DOWN, ROW2_DOWN.delay),
  row3In: ofMotion(ROW3_IN, ROW0_DOWN.delay),
  tint3In: ofMotion(TINT3_IN, ROW0_DOWN.delay),
  tint3Out: ofMotion(TINT3_OUT, TINT3_OUT.delay),
} as const;
const ROW2_SPEC = {
  init: { y: Number(ROW2_UP.from), move: STILL },
  removed: { y: Number(ROW2_UP.to), move: ROW_MOVES.row2Up },
  added: { y: Number(ROW2_DOWN.to), move: ROW_MOVES.row2Down },
  settled: { y: Number(ROW2_DOWN.to), move: STILL },
} as const;
const TINT3_SPEC = {
  init: { opacity: 0, move: STILL },
  removed: { opacity: 0, move: STILL },
  added: { opacity: 1, move: ROW_MOVES.tint3In },
  settled: { opacity: 0, move: ROW_MOVES.tint3Out },
} as const;

let setRowStep: (step: RowStep) => void = () => undefined;
const RowsScene = () => {
  const [step, setStep] = useState<RowStep>('init');
  useEffect(() => {
    setRowStep = setStep;
  }, []);
  const isDown = step === 'added' || step === 'settled';
  const row0Y = useDriven(isDown ? Number(ROW0_DOWN.to) : 0, step === 'added' ? ROW_MOVES.row0Down : STILL, 0);
  const row1Opacity = useDriven(step === 'init' ? 1 : 0, step === 'removed' ? ROW_MOVES.row1Out : STILL, 1);
  const row2Y = useDriven(ROW2_SPEC[step].y, ROW2_SPEC[step].move, Number(ROW2_UP.from));
  const row3Opacity = useDriven(isDown ? 1 : 0, step === 'added' ? ROW_MOVES.row3In : STILL, 0);
  const tint3Opacity = useDriven(TINT3_SPEC[step].opacity, TINT3_SPEC[step].move, 0);

  return (
    <div className="relative h-full w-full p-20">
      <div className="relative h-240 w-420">
        <motion.div data-move="row0" style={{ y: row0Y }} className="absolute inset-x-0 top-0 flex">
          <div data-move="tint0" className="pointer-events-none absolute inset-0 rounded-chip bg-sky-wash opacity-0" />
          <Row title={COPY.smallRowTitle} sub={COPY.waitRow3Sub} />
        </motion.div>
        <motion.div data-move="row1" style={{ y: 56, opacity: row1Opacity }} className="absolute inset-x-0 top-0 flex">
          <div data-move="tint1" className="pointer-events-none absolute inset-0 rounded-chip bg-sky-wash opacity-0" />
          <Row title={COPY.row1Title} sub={COPY.row1Sub} />
        </motion.div>
        <motion.div data-move="row2" style={{ y: row2Y }} className="absolute inset-x-0 top-0 flex">
          <div data-move="tint2" className="pointer-events-none absolute inset-0 rounded-chip bg-sky-wash opacity-0" />
          <Row title={COPY.waitRow2Title} sub={COPY.row2Sub} />
        </motion.div>
        <motion.div data-move="row3" style={{ y: 0, opacity: row3Opacity }} className="absolute inset-x-0 top-0 flex">
          <motion.div
            data-move="tint3"
            style={{ opacity: tint3Opacity }}
            className="pointer-events-none absolute inset-0 rounded-chip bg-sky-wash"
          />
          <Row title={COPY.row3Title} sub={COPY.row3Sub} />
        </motion.div>
      </div>
    </div>
  );
};

// ---- MOVE-limit-F23 ----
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
    barMove: ofMotion(BAR_NEAR),
    sum: Number(SUM_NEAR.to),
    sumMove: ofMotion(SUM_NEAR),
    amber: 100,
    amberMove: ofMotion(BAR_COLOR),
    say0: 0,
    say0Move: ofMotion(SAY0_OUT),
    say1: 1,
    say1Move: ofMotion(SAY1_IN),
    say2: 0,
    say2Move: STILL,
  },
  full: {
    bar: Number(BAR_FULL.to),
    barMove: ofMotion(BAR_FULL, BAR_FULL.delay),
    sum: Number(SUM_FULL.to),
    sumMove: ofMotion(SUM_FULL, SUM_FULL.delay),
    amber: 100,
    amberMove: STILL,
    say0: 0,
    say0Move: STILL,
    say1: 0,
    say1Move: ofMotion(SAY1_OUT, BAR_FULL.delay),
    say2: 1,
    say2Move: ofMotion(SAY2_IN, BAR_FULL.delay),
  },
} as const;

let setLimitPhase: (phase: LimitPhase) => void = () => undefined;
const LimitScene = () => {
  const [phase, setPhase] = useState<LimitPhase>('start');
  const spec = LIMIT_SPEC[phase];
  const barScale = useDriven(spec.bar, spec.barMove, Number(BAR_NEAR.from));
  const amberPct = useDriven(spec.amber, spec.amberMove, 0);
  const barFill = useTransform(amberPct, (p) => `color-mix(in srgb, var(--sky), var(--amber) ${p}%)`);
  const sumValue = useDriven(spec.sum, spec.sumMove, Number(SUM_NEAR.from));
  const [sumText, setSumText] = useState(() => formatLimitSum(Number(SUM_NEAR.from)));
  const say0Opacity = useDriven(spec.say0, spec.say0Move, 1);
  const say1Opacity = useDriven(spec.say1, spec.say1Move, 0);
  const say2Opacity = useDriven(spec.say2, spec.say2Move, 0);

  useEffect(() => {
    setLimitPhase = setPhase;
  }, []);

  useEffect(() => sumValue.on('change', (v) => setSumText(formatLimitSum(v))), [sumValue]);

  return (
    <div className="relative flex h-full w-full items-center justify-center p-20">
      <div className="relative flex w-360 shrink-0 flex-col gap-9 rounded-tile bg-fill p-14">
        <div className="relative flex shrink-0 justify-between text-small">
          <span className="leading-140 text-ink-quiet">{COPY.spentLabel}</span>
          <span data-move="sum" className="font-mono font-medium leading-140 text-ink">
            {sumText}
          </span>
        </div>
        <div className="relative flex h-5 w-full shrink-0 overflow-hidden rounded-full bg-fill-strong">
          <motion.div
            data-move="bar"
            style={{ scaleX: barScale, backgroundColor: barFill, transformOrigin: '0 50%' }}
            className="h-5 w-full rounded-full"
          />
        </div>
        <div className="relative h-20 text-small">
          <motion.span
            data-move="say0"
            style={{ opacity: say0Opacity }}
            className="absolute inset-0 leading-140 text-ink-quiet"
          >
            {COPY.limitSay0}
          </motion.span>
          <motion.span
            data-move="say1"
            style={{ opacity: say1Opacity }}
            className="absolute inset-0 leading-140 text-amber-text"
          >
            {COPY.limitSay1}
          </motion.span>
          <motion.span
            data-move="say2"
            style={{ opacity: say2Opacity }}
            className="absolute inset-0 font-semibold leading-140 text-ink"
          >
            {COPY.limitSay2}
          </motion.span>
        </div>
      </div>
    </div>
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
      { at: 0, run: () => setRowStep('removed') },
      { at: ROW0_DOWN.delay, run: () => setRowStep('added') },
      { at: TINT3_OUT.delay, run: () => setRowStep('settled') },
    ],
  },
  limit: {
    Scene: LimitScene,
    play: [
      { at: 0, run: () => setLimitPhase('near') },
      { at: BAR_FULL.delay, run: () => setLimitPhase('full') },
    ],
  },
};
