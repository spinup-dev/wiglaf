import { Image, View } from 'react-native';
import { Icon } from './icon.tsx';
import { M } from './metrics.ts';
import { type Tone, useTone } from './tokens.ts';

export type AppIconProps = { iconUrl?: string; label: string; toneName?: Tone };

/** Another company’s app. Shows the service icon, or the link sign. Never a letter. */
export const AppIcon = ({ iconUrl, label, toneName }: AppIconProps) => {
  const t = useTone(toneName);
  return (
    <View
      testID="app"
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{
        width: M.tileSize,
        height: M.tileSize,
        borderRadius: M.rButton,
        backgroundColor: t.white,
        borderWidth: M.appBorder,
        borderColor: t['app-line'],
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: t.ink,
        shadowOpacity: M.appShadowOp,
        shadowRadius: M.appShadowR,
        shadowOffset: { width: 0, height: M.appShadowY },
        elevation: M.appBorder,
        overflow: 'hidden',
      }}
    >
      {iconUrl ? (
        <Image source={{ uri: iconUrl }} style={{ width: M.appIcon, height: M.appIcon }} resizeMode="contain" />
      ) : (
        <Icon name="link" size={M.appIcon} color={t['ink-quiet']} />
      )}
    </View>
  );
};
