import { ICONS, type IconName } from '@app/tokens/web';

export type IconProps = {
  name: IconName;
  size: number;
  /** For a screen reader, when no word beside it says the same. */
  label?: string;
};

/** An icon by what it means. It takes the color of the words around it. */
export const Icon = ({ name, size, label }: IconProps) => {
  const Drawing = ICONS[name];
  const said = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return <Drawing size={size} {...said} data-icon={name} className="shrink-0" />;
};
