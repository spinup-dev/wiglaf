import { ICONS, type IconName } from '@app/tokens/web';

/** An icon by what it means. It takes the color of the words around it. */
export const Icon = ({ name, size }: { name: IconName; size: number }) => {
  const Drawing = ICONS[name];
  return <Drawing size={size} aria-hidden data-icon={name} className="shrink-0" />;
};
