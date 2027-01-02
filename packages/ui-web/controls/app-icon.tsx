import { useState } from 'react';
import { LINK_SIGN } from './link-sign.ts';

export type AppIconProps = {
  /** The id of the service. A new one tries its icon again. */
  service: string;
  /** The address of the icon that the service gives out, unchanged. Without one, or when it doesn't load, the link sign stands there. */
  icon?: string;
  /** For a screen reader, when the app's name doesn't stand beside it. */
  label?: string;
};

const Sign = ({ icon, label = '' }: Omit<AppIconProps, 'service'>) => {
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <img
      src={icon && !hasFailed ? icon : LINK_SIGN}
      alt={label}
      onError={() => setHasFailed(true)}
      className="flex size-23 shrink-0 object-contain"
    />
  );
};
/** Another company's app. It shows the icon which that service gives out, or the link sign. Never a letter. */
export const AppIcon = ({ service, ...sign }: AppIconProps) => (
  <span
    data-part="app"
    data-picture=""
    className="relative flex size-40 shrink-0 items-center justify-center rounded-button border border-app-line bg-white shadow-rest"
  >
    <Sign key={`${service} ${sign.icon}`} {...sign} />
  </span>
);
