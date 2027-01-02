import { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { beat, run, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type CheckProps = {
  /** Also read by a screen reader. */
  label: string;
  value: boolean;
  onChange?: (next: boolean) => void;
  isDisabled?: boolean;
  move?: string;
  toneName?: Tone;
};

/** A thing to tick. */
export const Check = ({ label, value, onChange, isDisabled = false, toneName }: CheckProps) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(value ? 1 : M.checkFrom)).current;
  const opacity = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    run(scale, value ? 1 : M.checkFrom, beat('choose', 'check', 'scale'), reduce);
    run(opacity, value ? 1 : 0, beat('choose', 'check', 'opacity'), reduce);
  }, [value, scale, opacity, reduce]);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, checked: value }}
      disabled={isDisabled}
      onPress={() => onChange?.(!value)}
      testID="check"
      style={{
        width: M.checkSize,
        height: M.checkSize,
        borderRadius: M.rChip,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: value ? t.ink : 'transparent',
        borderWidth: M.linePicked,
        borderColor: value ? t.ink : t['ink-quiet'],
        opacity: isDisabled ? M.disabled : 1,
      }}
    >
      <Animated.View style={{ opacity, transform: [{ scale }] }}>
        <Icon name="check" size={M.checkIcon} color={t['on-ink']} />
      </Animated.View>
    </Pressable>
  );
};
