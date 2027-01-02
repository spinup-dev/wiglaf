import { brand, figure, svgText, type Trade } from '@app/brand';
import { useId } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { M } from './metrics.ts';
import { type Palette, type Tone, useTone, useToneName } from './tokens.ts';

export type FaceState = 'here' | 'working' | 'needsYou' | 'notSure' | 'notLooking' | 'resting';

export type FaceProps = {
  helper: Trade;
  size?: number;
  state?: FaceState;
  tile?: boolean;
  toneName?: Tone;
};

const BOSS = brand.name.toLowerCase() as Trade;

const BG = {
  [BOSS]: 'coral-tint',
  web: 'sky-tint',
  code: 'mint-tint',
  numbers: 'amber-tint',
  writing: 'pink-tint',
  people: 'violet-tint',
} as Record<Trade, keyof Palette>;

const poseOf = (state: FaceState): { look?: readonly [number, number]; shut?: boolean } => {
  if (state === 'working') return { look: [-2, 2] };
  if (state === 'needsYou') return { look: [0, -3] };
  if (state === 'notSure') return { look: [3, -1] };
  if (state === 'notLooking') return { shut: true };
  return {};
};

/** The lead helper or another. */
export const Face = ({ helper, size = M.faceSize, state = 'here', tile = true, toneName }: FaceProps) => {
  const t = useTone(toneName);
  const theme = useToneName(toneName);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const inner = tile ? size * M.faceScale : size;
  const pose = poseOf(state);
  const xml = svgText(
    figure({
      trade: helper,
      size: inner,
      theme,
      ...(pose.look ? { look: pose.look } : {}),
      ...(pose.shut ? { shut: true } : {}),
    }),
    id,
  );
  return (
    <View
      testID="face"
      accessibilityRole="image"
      accessibilityLabel={helper}
      style={{
        width: size,
        height: size,
        borderRadius: tile ? (size === M.faceSize ? M.rTile : M.rButton) : 0,
        overflow: 'hidden',
        backgroundColor: tile ? t[BG[helper]] : 'transparent',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <SvgXml xml={xml} width={inner} height={inner * M.figureRatio} />
    </View>
  );
};
