import { Pressable, Text, View } from 'react-native';
import { M } from './metrics.ts';
import { F, leading, type Palette, type Tone, useTone } from './tokens.ts';

export type Hue = 'mint' | 'sky' | 'amber' | 'pink' | 'violet' | 'coral' | 'own';

export type ChipProps = {
  label: string;
  hue?: Hue;
  dot?: boolean;
  isChosen?: boolean;
  isDisabled?: boolean;
  move?: string;
  onPress?: () => void;
  toneName?: Tone;
};

const paletteOf = (hue: Hue | undefined, t: Palette) =>
  hue
    ? { bg: t[`${hue}-tint`], fg: t[`${hue}-text`], dot: t[hue] }
    : { bg: t['fill-strong'], fg: t['ink-soft'], dot: t['ink-quiet'] };

const Dot = ({ color }: { color: string }) => (
  <View style={{ width: M.dot, height: M.dot, borderRadius: M.dot / 2, backgroundColor: color }} />
);

/** A short label, or a thing to say next. */
export const Chip = ({ label, hue, dot = false, isChosen, isDisabled = false, onPress, toneName }: ChipProps) => {
  const t = useTone(toneName);
  const c = paletteOf(hue, t);
  const interactive = onPress !== undefined || isChosen !== undefined || isDisabled;
  if (!interactive) {
    return (
      <View
        testID="chip"
        style={{
          height: M.chipH,
          paddingHorizontal: M.chipPad,
          borderRadius: M.rChip,
          backgroundColor: c.bg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: M.chipGap,
        }}
      >
        {dot ? <Dot color={c.dot} /> : null}
        <Text
          style={{
            color: c.fg,
            fontSize: F.small.size,
            lineHeight: leading(F.small.size, M.leading120),
            fontWeight: '500',
          }}
        >
          {label}
        </Text>
      </View>
    );
  }
  const chosen = isChosen === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, selected: isChosen }}
      disabled={isDisabled}
      onPress={onPress}
      testID="chip"
      style={({ pressed }) => ({
        height: M.control,
        paddingHorizontal: M.chipPressPad,
        borderRadius: M.rTile,
        backgroundColor: pressed ? t['fill-hover'] : c.bg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: M.chipGap,
        borderWidth: M.linePicked,
        borderColor: chosen ? t.ink : 'transparent',
        opacity: isDisabled ? M.disabled : 1,
        transform: [{ scale: pressed ? M.pressScale : 1 }],
      })}
    >
      {dot ? <Dot color={c.dot} /> : null}
      <Text
        style={{
          color: chosen ? t.ink : c.fg,
          fontSize: F.ui.size,
          lineHeight: leading(F.ui.size, M.leading120),
          fontWeight: '400',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
};
