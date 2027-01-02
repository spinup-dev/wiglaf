import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { type Beat, beat, F, leading, type Palette, run, spin, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type ButtonProps = {
  /** Also when only the icon shows: a screen reader says it. */
  label: string;
  kind?: 'plain' | 'primary' | 'yes' | 'bare';
  size?: 'normal' | 'main';
  icon?: IconName;
  /** The icon alone, in a square. */
  isIconOnly?: boolean;
  state?: 'ready' | 'working' | 'done';
  isDisabled?: boolean;
  onPress?: () => void;
  toneName?: Tone;
};

type ButtonState = NonNullable<ButtonProps['state']>;
type FadePart = 'label' | 'busy' | 'done';

/** When each fade starts, counted from the press in design/motion.json. */
const PLAN: Record<ButtonState, Record<FadePart, readonly [number, number, number]>> = {
  ready: { label: [1, 1, 2100], busy: [0, 0, 0], done: [0, 1, 2100] },
  working: { label: [0, 0, 0], busy: [1, 0, 0], done: [0, 1, 1000] },
  done: { label: [0, 0, 0], busy: [0, 1, 1000], done: [1, 0, 1000] },
};
const PARTS: readonly FadePart[] = ['label', 'busy', 'done'];

const colorsOf = (kind: NonNullable<ButtonProps['kind']>, t: Palette, pressed: boolean) => {
  if (kind === 'primary') return { bg: pressed ? t['ink-soft'] : t.ink, fg: t.white, ring: t.white };
  if (kind === 'yes') return { bg: pressed ? t['coral-light'] : t.coral, fg: t['on-coral'], ring: t['on-coral'] };
  if (kind === 'bare') return { bg: pressed ? t.fill : 'transparent', fg: t.ink, ring: t.ink };
  return { bg: pressed ? t['fill-hover'] : t['fill-strong'], fg: t.ink, ring: t.ink };
};

const sizeOf = (kind: NonNullable<ButtonProps['kind']>, size: ButtonProps['size'], iconOnly: boolean) => {
  const main = kind === 'yes' || size === 'main';
  return {
    height: main ? M.main : M.control,
    width: iconOnly ? (main ? M.main : M.control) : undefined,
    pad: iconOnly ? M.none : main ? M.btnPadMain : M.btnPad,
    main,
  };
};

const fadeBeat = (part: FadePart, plan: readonly [number, number, number]): Beat =>
  beat('button', part, 'opacity', { nth: plan[1], since: plan[2] });

const useFades = (state: ButtonState, reduce: boolean) => {
  const label = useRef(new Animated.Value(state === 'ready' ? 1 : 0)).current;
  const busy = useRef(new Animated.Value(state === 'working' ? 1 : 0)).current;
  const done = useRef(new Animated.Value(state === 'done' ? 1 : 0)).current;
  useEffect(() => {
    const values: Record<FadePart, Animated.Value> = { label, busy, done };
    for (const part of PARTS) {
      const plan = PLAN[state][part];
      run(values[part], plan[0], fadeBeat(part, plan), reduce);
    }
  }, [state, reduce, label, busy, done]);
  return { label, busy, done };
};

const Ring = ({ color }: { color: string }) => {
  const reduce = useReduceMotion();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => spin(turn, beat('button', 'ring', 'turn'), reduce), [turn, reduce]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${M.turn}deg`] });
  return (
    <Animated.View
      testID="ring"
      style={{
        width: M.ring,
        height: M.ring,
        borderRadius: M.ring / 2,
        borderWidth: M.ringStroke,
        borderColor: color,
        borderTopColor: 'transparent',
        transform: [{ rotate }],
      }}
    />
  );
};

type InnerProps = {
  label: string;
  icon: IconName | undefined;
  isIconOnly: boolean;
  fg: string;
  size: ReturnType<typeof sizeOf>;
  ops: ReturnType<typeof useFades>;
  state: ButtonState;
};

const Inner = ({ label, icon, isIconOnly, fg, size, ops, state }: InnerProps) => {
  const type = size.main ? F.row : F.ui;
  const middle = { position: 'absolute' as const, top: M.none, bottom: M.none, left: M.none, right: M.none };
  return (
    <>
      <Animated.View
        testID="label"
        style={{ opacity: ops.label, flexDirection: 'row', alignItems: 'center', gap: M.btnGap }}
      >
        {icon ? <Icon name={icon} size={isIconOnly ? M.iconLg : M.iconSm} color={fg} /> : null}
        {isIconOnly ? null : (
          <Text
            style={{
              color: fg,
              fontSize: type.size,
              lineHeight: leading(type.size, M.leading120),
              fontWeight: '600',
            }}
          >
            {label}
          </Text>
        )}
      </Animated.View>
      <Animated.View
        testID="busy"
        style={{ ...middle, opacity: ops.busy, alignItems: 'center', justifyContent: 'center' }}
      >
        {state === 'working' ? <Ring color={fg} /> : null}
      </Animated.View>
      <Animated.View
        testID="done"
        style={{ ...middle, opacity: ops.done, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="check" size={M.iconSm} color={fg} />
      </Animated.View>
    </>
  );
};

/** Anything you press. While it works, its words give way to a ring, and its width stays. */
export const Button = ({
  label,
  kind = 'plain',
  size = 'normal',
  icon,
  isIconOnly = false,
  state = 'ready',
  isDisabled = false,
  onPress,
  toneName,
}: ButtonProps) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const [pressed, setPressed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const ops = useFades(state, reduce);
  const c = colorsOf(kind, t, pressed);
  const s = sizeOf(kind, size, isIconOnly);
  const canPress = !isDisabled && state === 'ready';
  const down = () => {
    if (!canPress) return;
    setPressed(true);
    scale.stopAnimation();
    scale.setValue(M.pressScale);
  };
  const up = () => {
    setPressed(false);
    run(scale, 1, beat('button', 'button', 'scale', { nth: 1, since: M.none }), reduce);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: state === 'working' }}
      disabled={isDisabled}
      onPress={canPress ? onPress : undefined}
      onPressIn={down}
      onPressOut={up}
      testID={kind === 'primary' || kind === 'yes' ? kind : 'button'}
      style={{ opacity: isDisabled ? M.disabled : 1 }}
    >
      <Animated.View
        testID="button-box"
        style={{
          height: s.height,
          width: s.width,
          paddingHorizontal: s.pad,
          borderRadius: M.rButton,
          backgroundColor: c.bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: M.btnGap,
          transform: [{ scale }],
        }}
      >
        <Inner label={label} icon={icon} isIconOnly={isIconOnly} fg={c.fg} size={s} ops={ops} state={state} />
      </Animated.View>
    </Pressable>
  );
};
