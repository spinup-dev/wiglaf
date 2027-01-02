import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { M } from './metrics.ts';
import { F, leading, type Tone, useTone } from './tokens.ts';

export type CursorHue = 'sky' | 'mint' | 'violet' | 'coral' | 'amber' | 'pink';

export type CursorProps = {
  name: string;
  hue?: CursorHue;
  state?: 'moving' | 'resting';
  toneName?: Tone;
};

const ARROW = 'M4 3l17 9.5-7.4 1.8L9.8 22z';

/** Where a helper or a person is pointing. */
export const Cursor = ({ name, hue = 'sky', state = 'moving', toneName }: CursorProps) => {
  const t = useTone(toneName);
  const color = t[hue];
  const moving = state === 'moving';
  return (
    <View
      testID="cursor"
      accessibilityLabel={name}
      style={{ width: moving ? M.cursorW : M.cursorRest, height: moving ? M.cursorH : M.cursorRest }}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, alignItems: 'flex-start' }}>
        <Svg width={M.cursorIconW} height={M.cursorIconH} viewBox="0 0 24 26">
          <Path d={ARROW} fill={color} stroke={t.white} strokeWidth={M.cursorStroke} />
        </Svg>
        {moving ? (
          <View
            style={{
              marginTop: M.cursorLabelTop,
              marginLeft: M.cursorLabelLeft,
              paddingVertical: M.cursorLabelPadY,
              paddingHorizontal: M.cursorLabelPadX,
              borderRadius: M.rChip,
              backgroundColor: color,
            }}
          >
            <Text
              style={{
                color: t['on-hue'],
                fontSize: F.tiny.size,
                lineHeight: leading(F.tiny.size, M.leading120),
                fontWeight: '600',
              }}
            >
              {name}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};
