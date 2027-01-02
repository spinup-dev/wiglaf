import { ICONS, type IconName } from '@app/tokens/phone';
import { type InkToken, useInk } from './theme.ts';

export type { IconName };

export type IconProps = {
  name: IconName;
  size: number;
  ink?: InkToken;
};

/** An icon by what it means, in the colour of a token of the current theme. */
export const Icon = ({ name, size, ink = '--color-ink' }: IconProps) => {
  const color = useInk(ink);
  const Drawing = ICONS[name];
  return <Drawing size={size} color={color} testID={`icon-${name}`} />;
};
