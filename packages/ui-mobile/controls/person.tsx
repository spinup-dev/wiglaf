import { Image, Text, View } from 'react-native';
import { M } from './metrics.ts';
import { F, leading, type Palette, type Tone, useTone } from './tokens.ts';

export type PersonProps = {
  name: string;
  picture?: string;
  color?: 1 | 2 | 3 | 4 | 5;
  state?: 'rest' | 'away' | 'typing';
  toneName?: Tone;
};

const BG = { 1: 'own-deep', 2: 'sky-deep', 3: 'violet-deep', 4: 'person-4', 5: 'pink-deep' } as const;

const Badge = ({ t }: { t: Palette }) => (
  <View
    style={{
      position: 'absolute',
      right: M.badgeOffset,
      bottom: M.badgeOffset,
      width: M.badge,
      height: M.badge,
      borderRadius: M.badge / 2,
      backgroundColor: t.mint,
      borderWidth: M.badgeBorder,
      borderColor: t.pane,
    }}
  />
);

/** Someone, in a circle. */
export const Person = ({ name, picture, color = 1, state = 'rest', toneName }: PersonProps) => {
  const t = useTone(toneName);
  const letter = (name.trim()[0] ?? '').toUpperCase();
  return (
    <View
      testID="person"
      accessibilityRole="image"
      accessibilityLabel={name}
      style={{ width: M.personSize, height: M.personSize, opacity: state === 'away' ? M.disabled : 1 }}
    >
      <View
        style={{
          width: M.personSize,
          height: M.personSize,
          borderRadius: M.personSize / 2,
          backgroundColor: t[BG[color]],
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {picture ? (
          <Image source={{ uri: picture }} style={{ width: M.personSize, height: M.personSize }} resizeMode="cover" />
        ) : (
          <Text
            style={{
              color: t.white,
              fontSize: F.row.size,
              lineHeight: leading(F.row.size, M.leading120),
              fontWeight: '600',
            }}
          >
            {letter}
          </Text>
        )}
      </View>
      {state === 'typing' ? <Badge t={t} /> : null}
    </View>
  );
};
