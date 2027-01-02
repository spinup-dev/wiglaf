import { Text, View } from 'react-native';
import { M } from './metrics.ts';
import { F, leading, type Tone, useTone } from './tokens.ts';

export type CompanyProps = { name: string; big?: boolean; toneName?: Tone };

/** A company, in a square. */
export const Company = ({ name, big = false, toneName }: CompanyProps) => {
  const t = useTone(toneName);
  const letter = (name.trim()[0] ?? '').toUpperCase();
  const side = big ? M.companyBig : M.personSize;
  const type = big ? F.h2 : F.row;
  return (
    <View
      testID="company"
      accessibilityRole="image"
      accessibilityLabel={name}
      style={{
        width: side,
        height: side,
        borderRadius: M.rButton,
        backgroundColor: t['own-deep'],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: t.white,
          fontSize: type.size,
          lineHeight: leading(type.size, M.leading120),
          fontWeight: '600',
        }}
      >
        {letter}
      </Text>
    </View>
  );
};
