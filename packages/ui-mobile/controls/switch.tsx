import { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { M } from './metrics.ts';
import { beat, run, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type SwitchProps = {
  /** Also read by a screen reader. */
  label: string;
  value: boolean;
  onChange?: (next: boolean) => void;
  isDisabled?: boolean;
  move?: string;
  toneName?: Tone;
};

/** On or off, at once. */
export const Switch = ({ label, value, onChange, isDisabled = false, toneName }: SwitchProps) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const knob = useRef(new Animated.Value(value ? M.switchTravel : 0)).current;
  useEffect(() => {
    run(knob, value ? M.switchTravel : 0, beat('choose', 'switch-dot', 'x'), reduce);
  }, [value, knob, reduce]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, checked: value }}
      disabled={isDisabled}
      onPress={() => onChange?.(!value)}
      testID="switch"
      style={{
        width: M.switchW,
        height: M.switchH,
        borderRadius: M.pill,
        backgroundColor: value ? t['mint-light'] : t['fill-strong'],
        borderWidth: M.hair,
        borderColor: value ? t['mint-deep'] : t.line,
        padding: M.switchPad,
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        opacity: isDisabled ? M.disabled : 1,
      }}
    >
      <Animated.View
        style={{
          width: M.switchKnob,
          height: M.switchKnob,
          borderRadius: M.switchKnob / 2,
          backgroundColor: value ? t['on-hue'] : t['ink-quiet'],
          transform: [{ translateX: knob }],
        }}
      />
    </Pressable>
  );
};
