import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from './icon.tsx';
import { M } from './metrics.ts';
import { type Palette, type Tone, useTone } from './tokens.ts';

export type FileTileProps = { kind: 'doc' | 'sheet' | 'slides' | 'app' | 'board' | 'film'; toneName?: Tone };

type TileKind = FileTileProps['kind'];
const MAP: Record<TileKind, { icon: IconName; hue: keyof Palette }> = {
  doc: { icon: 'file-text', hue: 'pink' },
  sheet: { icon: 'sheet', hue: 'amber' },
  slides: { icon: 'presentation', hue: 'mint' },
  app: { icon: 'layout-grid', hue: 'violet' },
  board: { icon: 'pen-tool', hue: 'sky' },
  film: { icon: 'film', hue: 'coral' },
};

/** The sign of a file, in the color of its kind. */
export const FileTile = ({ kind, toneName }: FileTileProps) => {
  const t = useTone(toneName);
  const m = MAP[kind];
  const id = `tile-${kind}`;
  const light = t[`${m.hue}-light` as keyof Palette];
  const base = t[m.hue];
  return (
    <View
      testID="file"
      style={{
        width: M.tileSize,
        height: M.tileSize,
        borderRadius: M.rButton,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={M.tileSize} height={M.tileSize} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={base} />
          </LinearGradient>
        </Defs>
        <Rect width={M.tileSize} height={M.tileSize} fill={`url(#${id})`} />
      </Svg>
      <Icon name={m.icon} size={M.tileIcon} color={t['on-hue']} />
    </View>
  );
};
