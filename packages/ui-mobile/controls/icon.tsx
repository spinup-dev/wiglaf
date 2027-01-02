import { ICONS, type IconName } from '@app/tokens/phone';
import type { StyleProp, ViewStyle } from 'react-native';

export type { IconName };

/** An icon by what it means. Color comes from the `color` prop (tokens). */
export const Icon = ({
  name,
  size,
  color,
  style,
}: {
  name: IconName;
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) => {
  const Drawing = ICONS[name];
  return <Drawing width={size} height={size} color={color} style={style} data-icon={name} />;
};
