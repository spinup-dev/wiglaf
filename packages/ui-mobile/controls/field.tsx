import { useEffect, useRef, useState } from 'react';
import { Animated, Text, TextInput, View } from 'react-native';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { beat, F, leading, type Palette, run, runLayout, type Tone, useReduceMotion, useTone } from './tokens.ts';

export type FieldKind = 'text' | 'number' | 'date' | 'secret';

export type FieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  lines?: number;
  kind?: FieldKind;
  size?: 'normal' | 'main';
  isDisabled?: boolean;
  isTracked?: boolean;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  toneName?: Tone;
};

const borderOf = (hasError: boolean, focused: boolean, t: Palette) => {
  if (hasError) return { color: t.bad, width: M.hair };
  if (focused) return { color: t.ink, width: M.linePicked };
  return { color: t.line, width: M.hair };
};

const inputStyle = (multi: boolean, t: Palette) => ({
  flex: M.fill,
  minWidth: 0,
  color: t.ink,
  fontSize: F.lead.size,
  lineHeight: leading(F.lead.size, M.leading140),
  padding: 0,
  textAlignVertical: (multi ? 'top' : 'center') as 'top' | 'center',
});

const useWhy = (hasError: boolean, reduce: boolean) => {
  const height = useRef(new Animated.Value(hasError ? M.whyH : 0)).current;
  const opacity = useRef(new Animated.Value(hasError ? 1 : 0)).current;
  useEffect(() => {
    if (hasError) {
      runLayout(height, M.whyH, beat('fieldWrong', 'why', 'h', 0), reduce);
      run(opacity, 1, beat('fieldWrong', 'why', 'opacity', 0), reduce);
    } else {
      runLayout(height, 0, beat('fieldWrong', 'why', 'h', 1), reduce);
      run(opacity, 0, beat('fieldWrong', 'why', 'opacity', 1), reduce);
    }
  }, [hasError, height, opacity, reduce]);
  return { height, opacity };
};

type NoteProps = { shown: string; isTracked: boolean; why: ReturnType<typeof useWhy>; t: Palette };

const ErrorNote = ({ shown, isTracked, why, t }: NoteProps) => (
  <Animated.View
    testID={isTracked ? 'why' : undefined}
    accessibilityLiveRegion="polite"
    style={{ height: why.height, opacity: why.opacity, overflow: 'hidden' }}
  >
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: M.noteGap, height: M.whyH }}>
      <Icon name="warning" size={M.icon14} color={t.bad} />
      <Text
        testID={isTracked ? 'bad-text' : undefined}
        style={{ color: t.bad, fontSize: F.small.size, lineHeight: leading(F.small.size, M.leading140), flex: 1 }}
      >
        {shown}
      </Text>
    </View>
  </Animated.View>
);

type FootProps = {
  error: string | undefined;
  hint: string | undefined;
  shown: string;
  isTracked: boolean;
  why: ReturnType<typeof useWhy>;
  t: Palette;
};

const Foot = ({ error, hint, shown, isTracked, why, t }: FootProps) => {
  if (error !== undefined) return <ErrorNote shown={shown} isTracked={isTracked} why={why} t={t} />;
  if (!hint) return null;
  return (
    <Text
      style={{
        color: t['ink-quiet'],
        fontSize: F.small.size,
        lineHeight: leading(F.small.size, M.leading140),
      }}
    >
      {hint}
    </Text>
  );
};

type BoxProps = {
  label: string;
  value: string;
  placeholder: string | undefined;
  lines: number;
  kind: FieldKind;
  isDisabled: boolean;
  border: { color: string; width: number };
  onChange: ((value: string) => void) | undefined;
  onFocus: () => void;
  onBlur: () => void;
  t: Palette;
};

const Box = ({
  label,
  value,
  placeholder,
  lines,
  kind,
  isDisabled,
  border,
  onChange,
  onFocus,
  onBlur,
  t,
}: BoxProps) => {
  const multi = lines > 1;
  const minHeight = multi ? M.fieldH + (lines - 1) * M.multiStep : M.fieldH;
  return (
    <View
      testID="field"
      style={{
        minHeight,
        borderRadius: M.rButton,
        backgroundColor: t.fill,
        borderWidth: border.width,
        borderColor: border.color,
        paddingHorizontal: M.fieldPad,
        paddingVertical: multi ? M.fieldPadY : 0,
        flexDirection: 'row',
        alignItems: multi ? 'flex-start' : 'center',
        gap: M.fieldGap,
      }}
    >
      <TextInput
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled }}
        value={value}
        onChangeText={onChange}
        editable={!isDisabled}
        multiline={multi}
        secureTextEntry={kind === 'secret'}
        keyboardType={kind === 'number' ? 'numeric' : 'default'}
        placeholder={placeholder}
        placeholderTextColor={t['ink-quiet']}
        onFocus={onFocus}
        onBlur={onBlur}
        style={inputStyle(multi, t)}
      />
    </View>
  );
};

/** One line, or a few, that you fill in. */
export const Field = ({
  label,
  value = '',
  placeholder,
  hint,
  error,
  lines = 1,
  kind = 'text',
  isDisabled = false,
  isTracked = false,
  onChange,
  onBlur,
  toneName,
}: FieldProps) => {
  const t = useTone(toneName);
  const reduce = useReduceMotion();
  const [focused, setFocused] = useState(false);
  const last = useRef(error ?? '');
  if (error) last.current = error;
  const hasError = Boolean(error);
  const why = useWhy(hasError, reduce);
  const border = borderOf(hasError, focused, t);
  const blur = () => {
    setFocused(false);
    onBlur?.();
  };
  return (
    <View style={{ width: M.fieldW, gap: M.fieldLabelGap, opacity: isDisabled ? M.disabled : 1 }}>
      <Text
        style={{
          color: t.ink,
          fontSize: F.ui.size,
          lineHeight: leading(F.ui.size, M.leading140),
          fontWeight: '500',
        }}
      >
        {label}
      </Text>
      <Box
        label={label}
        value={value}
        placeholder={placeholder}
        lines={lines}
        kind={kind}
        isDisabled={isDisabled}
        border={border}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={blur}
        t={t}
      />
      <Foot error={error} hint={hint} shown={error || last.current} isTracked={isTracked} why={why} t={t} />
    </View>
  );
};
