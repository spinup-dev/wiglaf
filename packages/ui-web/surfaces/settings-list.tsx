import type { IconName } from '@app/tokens/web';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';

export type SettingsEntry = {
  id: string;
  href: string;
  icon: IconName;
  label: string;
};

export type SettingsListItemProps = {
  icon: IconName;
  label: string;
  href?: string;
  isHere?: boolean;
  onPress?: () => void;
  className?: string;
};

/** One row in the settings navigation list. */
export const SettingsListItem = ({
  icon,
  label,
  href,
  isHere = false,
  onPress,
  className = '',
}: SettingsListItemProps) => {
  const tone = isHere ? 'bg-fill-strong text-ink' : 'text-ink-soft hover:bg-fill';
  const classes =
    `relative flex h-36 shrink-0 items-center gap-10 rounded-chip px-10 text-ui transition-colors time-leave ease-press ${FOCUS_RING} ${tone} ${className}`.trim();
  const body = (
    <>
      <span className={`flex shrink-0 ${isHere ? 'text-ink' : 'text-ink-quiet'}`}>
        <Icon name={icon} size={17} />
      </span>
      <span className="min-w-0 flex-1 truncate text-start leading-140">{label}</span>
    </>
  );
  if (href) {
    return (
      <a href={href} aria-current={isHere ? 'page' : undefined} onClick={onPress} className={classes}>
        {body}
      </a>
    );
  }
  return (
    <button type="button" aria-current={isHere ? 'page' : undefined} onClick={onPress} className={classes}>
      {body}
    </button>
  );
};

export type SettingsListProps = {
  here: string;
  items: readonly SettingsEntry[];
  label?: string;
  onSelect?: (href: string) => void;
  className?: string;
};

/** The list of settings pages. */
export const SettingsList = ({ here, items, label, onSelect, className = '' }: SettingsListProps) => (
  <nav
    data-part="settings-list"
    aria-label={label}
    className={`relative flex w-210 shrink-0 flex-col gap-2 px-12 ${className}`.trim()}
  >
    {items.map((item) => (
      <SettingsListItem
        key={item.id}
        icon={item.icon}
        label={item.label}
        href={item.href}
        isHere={here === item.href}
        {...(onSelect ? { onPress: () => onSelect(item.href) } : {})}
      />
    ))}
  </nav>
);
