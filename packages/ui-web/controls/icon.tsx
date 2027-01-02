import { ICONS, type IconName } from '@app/tokens/web';

/** An icon by what it means. It takes the color of the words around it. */
export const Icon = ({ name, size, label }: { name: IconName; size: number; label?: string }) => {
  const Drawing = ICONS[name];
  return (
    <Drawing
      size={size}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      data-icon={name}
      className="shrink-0"
    />
  );
};
