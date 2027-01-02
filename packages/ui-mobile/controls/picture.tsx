import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { F, leading, type Tone, useTone } from './tokens.ts';

export type PictureState = 'loading' | 'shown' | 'failed';

export type PictureProps = {
  source: string;
  alt: string;
  width?: number;
  height?: number;
  failedText?: string;
  state?: PictureState;
  toneName?: Tone;
};

/** A photo or a page, small. */
export const Picture = ({
  source,
  alt,
  width = M.pictureW,
  height = M.pictureH,
  failedText = '',
  state: forced,
  toneName,
}: PictureProps) => {
  const t = useTone(toneName);
  const [own, setOwn] = useState<PictureState>('loading');
  const state = forced ?? own;
  const failed = state === 'failed';
  return (
    <View
      testID="picture"
      accessibilityRole="image"
      accessibilityLabel={alt}
      style={{
        width,
        height,
        borderRadius: M.rButton,
        overflow: 'hidden',
        backgroundColor: failed ? t.fill : t['fill-strong'],
        alignItems: 'center',
        justifyContent: 'center',
        gap: M.pictureGap,
      }}
    >
      {failed ? (
        <>
          <Icon name="picture" size={M.pictureIcon} color={t['ink-quiet']} />
          <Text
            style={{
              color: t['ink-quiet'],
              fontSize: F.tiny.size,
              lineHeight: leading(F.tiny.size, M.leading140),
              fontWeight: '400',
            }}
          >
            {failedText}
          </Text>
        </>
      ) : (
        <Image
          source={{ uri: source }}
          accessibilityIgnoresInvertColors
          onLoad={() => {
            if (!forced) setOwn('shown');
          }}
          onError={() => {
            if (!forced) setOwn('failed');
          }}
          style={{ width, height, opacity: state === 'shown' ? 1 : 0 }}
          resizeMode="cover"
        />
      )}
    </View>
  );
};
