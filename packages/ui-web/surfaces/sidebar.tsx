import { brand, type Trade } from '@app/brand';
import type { IconName } from '@app/tokens/web';
import { Icon } from '../controls/index.ts';
import { BrandMark, HelperTile } from './brand-svg.tsx';

export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: IconName;
  count?: number;
};

export type NavHelper = {
  id: string;
  href: string;
  trade: Trade;
  name: string;
  status: string;
};

export type NavAccount = {
  initial: string;
  name: string;
  workspace: string;
  spentPercent: number;
  spentLabel: string;
  spentText: string;
  href?: string;
  onPress?: () => void;
};

export type SidebarRowProps = {
  icon: IconName;
  label: string;
  href?: string;
  isHere?: boolean;
  count?: number;
  onPress?: () => void;
  className?: string;
};

/** One navigation line in the left bar. */
export const SidebarRow = ({ icon, label, href, isHere = false, count, onPress, className = '' }: SidebarRowProps) => {
  const tone = isHere ? 'bg-here border-here-line text-ink' : 'border-transparent text-ink-soft hover:bg-fill';
  const classes =
    `relative flex h-34 shrink-0 items-center gap-10 rounded-button border px-9 text-ui transition-colors time-leave ease-press focus-visible:focus-ring ${tone} ${className}`.trim();
  const body = (
    <>
      <span className={`flex shrink-0 ${isHere ? 'text-ink' : 'text-ink-quiet'}`}>
        <Icon name={icon} size={17} />
      </span>
      <span className="min-w-0 flex-1 truncate text-start leading-140">{label}</span>
      {count && count > 0 ? (
        <span className="relative flex h-20 min-w-20 shrink-0 items-center justify-center rounded-full bg-coral text-tiny font-bold text-on-coral">
          {count}
        </span>
      ) : null}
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

export type SidebarProps = {
  here: string;
  items: readonly NavItem[];
  channels?: readonly NavItem[];
  channelsLabel?: string;
  newChannelLabel?: string;
  onNewChannel?: () => void;
  helpers?: readonly NavHelper[];
  helpersLabel?: string;
  account?: NavAccount;
  searchLabel?: string;
  onSearch?: () => void;
  navLabel?: string;
  onNavigate?: (href: string) => void;
  className?: string;
};

const AccountFoot = ({ account }: { account: NavAccount }) => {
  const pct = Math.min(100, Math.max(0, account.spentPercent));
  const classes =
    'relative flex shrink-0 flex-col gap-9 rounded-button border border-line bg-raised pt-9 pe-10 pb-10 ps-10 text-start transition-colors time-leave ease-press hover:bg-fill focus-visible:focus-ring';
  const body = (
    <>
      <div className="relative flex shrink-0 items-center gap-10">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-own-deep text-tiny font-semibold text-white">
          {account.initial}
        </div>
        <div className="relative flex min-w-0 flex-1 shrink-0 flex-col">
          <span className="truncate text-ui leading-130 text-ink">{account.name}</span>
          <span className="truncate text-tiny font-normal leading-130 text-ink-quiet">{account.workspace}</span>
        </div>
        <span className="flex shrink-0 text-ink-quiet">
          <Icon name="chevron-down" size={16} />
        </span>
      </div>
      <div className="relative flex h-4 w-full shrink-0 rounded-full bg-fill-strong">
        <div className="h-4 rounded-full bg-ink" style={{ width: `${pct}%` }} />
      </div>
      <div className="relative flex shrink-0 justify-between text-tiny font-normal text-ink-quiet">
        <span className="leading-140">{account.spentLabel}</span>
        <span className="font-mono leading-140 text-ink-soft">{account.spentText}</span>
      </div>
    </>
  );
  if (account.href) {
    return (
      <a href={account.href} data-part="account" onClick={account.onPress} className={classes}>
        {body}
      </a>
    );
  }
  return (
    <button type="button" data-part="account" onClick={account.onPress} className={classes}>
      {body}
    </button>
  );
};

/** The left bar, with your account and today's spend at its foot. */
export const Sidebar = ({
  here,
  items,
  channels = [],
  channelsLabel,
  newChannelLabel,
  onNewChannel,
  helpers = [],
  helpersLabel,
  account,
  searchLabel,
  onSearch,
  navLabel,
  onNavigate,
  className = '',
}: SidebarProps) => (
  <nav
    data-part="sidebar"
    aria-label={navLabel}
    className={`relative flex w-232 shrink-0 flex-col gap-2 pt-16 pe-12 pb-14 ps-12 ${className}`.trim()}
  >
    <div className="relative mb-6 flex h-40 shrink-0 items-center gap-9 px-8">
      <BrandMark size={26} />
      <div className="relative flex min-w-0 flex-1 shrink-0">
        <span className="text-h3 font-bold leading-140 text-ink">{brand.written}</span>
      </div>
      {searchLabel ? (
        <button
          type="button"
          aria-label={searchLabel}
          onClick={onSearch}
          className="relative flex shrink-0 items-center justify-center rounded-chip text-ink-quiet hover:text-ink focus-visible:focus-ring"
        >
          <Icon name="search" size={17} />
        </button>
      ) : null}
    </div>
    {items.map((item) => (
      <SidebarRow
        key={item.id}
        icon={item.icon}
        label={item.label}
        href={item.href}
        isHere={here === item.href}
        {...(item.count !== undefined ? { count: item.count } : {})}
        {...(onNavigate ? { onPress: () => onNavigate(item.href) } : {})}
      />
    ))}
    {channels.length > 0 && channelsLabel ? (
      <div className="relative flex h-33 shrink-0 items-end justify-between pe-10 pb-4 ps-10">
        <span className="text-tiny leading-130 text-ink-quiet">{channelsLabel}</span>
        {newChannelLabel ? (
          <button
            type="button"
            aria-label={newChannelLabel}
            onClick={onNewChannel}
            className="relative flex shrink-0 items-center justify-center rounded-mark text-ink-quiet hover:text-ink focus-visible:focus-ring"
          >
            <Icon name="plus" size={14} />
          </button>
        ) : null}
      </div>
    ) : null}
    {channels.map((channel) => (
      <SidebarRow
        key={channel.id}
        icon={channel.icon}
        label={channel.label}
        href={channel.href}
        isHere={here === channel.href}
        {...(channel.count !== undefined ? { count: channel.count } : {})}
        {...(onNavigate ? { onPress: () => onNavigate(channel.href) } : {})}
      />
    ))}
    {helpers.length > 0 && helpersLabel ? (
      <div className="relative flex h-33 shrink-0 items-end justify-between pe-10 pb-4 ps-10">
        <span className="text-tiny leading-130 text-ink-quiet">{helpersLabel}</span>
      </div>
    ) : null}
    {helpers.map((helper) => (
      <a
        key={helper.id}
        href={helper.href}
        onClick={onNavigate ? () => onNavigate(helper.href) : undefined}
        className="relative flex h-40 shrink-0 items-center gap-10 rounded-button px-10 text-start transition-colors time-leave ease-press hover:bg-fill focus-visible:focus-ring"
      >
        <HelperTile trade={helper.trade} size="small" />
        <div className="relative flex min-w-0 flex-1 shrink-0 flex-col">
          <span className="truncate text-ui leading-130 text-ink">{helper.name}</span>
          <span className="truncate text-tiny font-normal leading-130 text-ink-quiet">{helper.status}</span>
        </div>
      </a>
    ))}
    <div className="min-w-0 flex-1" />
    {account ? <AccountFoot account={account} /> : null}
  </nav>
);
