import type { IconName } from '@app/tokens/web';
import { Icon } from '../controls/index.ts';
import { BrandMark, HelperTile } from './brand-svg.tsx';
import { FOCUS_RING } from './focus.ts';
import type { NavAccount, NavHelper, NavItem } from './sidebar.tsx';

export type RailRowProps = {
  icon: IconName;
  label: string;
  href?: string;
  isHere?: boolean;
  hasUnread?: boolean;
  onPress?: () => void;
  className?: string;
};

/** One icon stop in the folded left bar. */
export const RailRow = ({
  icon,
  label,
  href,
  isHere = false,
  hasUnread = false,
  onPress,
  className = '',
}: RailRowProps) => {
  const tone = isHere ? 'bg-here border-here-line text-ink' : 'border-transparent text-ink-quiet hover:bg-fill';
  const classes =
    `relative flex h-34 w-40 shrink-0 items-center justify-center rounded-button border transition-colors time-leave ease-press ${FOCUS_RING} ${tone} ${className}`.trim();
  const body = (
    <>
      <Icon name={icon} size={18} />
      {hasUnread ? <span aria-hidden className="absolute end-5 top-3 h-9 w-9 rounded-full bg-coral" /> : null}
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        aria-label={label}
        aria-current={isHere ? 'page' : undefined}
        onClick={onPress}
        className={classes}
      >
        {body}
      </a>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={isHere ? 'page' : undefined}
      onClick={onPress}
      className={classes}
    >
      {body}
    </button>
  );
};

type RailAccountProps = {
  account: Pick<NavAccount, 'initial' | 'name' | 'spentPercent' | 'href' | 'onPress'>;
};

const RailAccount = ({ account }: RailAccountProps) => {
  const pct = Math.min(100, Math.max(0, account.spentPercent));
  const press = {
    'aria-label': account.name,
    onClick: account.onPress,
    className: `relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full bg-own-deep text-ui font-semibold text-white ${FOCUS_RING}`,
  };
  return (
    <div className="relative flex shrink-0 flex-col items-center gap-9 pb-10">
      {account.href ? (
        <a href={account.href} {...press}>
          {account.initial}
        </a>
      ) : (
        <button type="button" {...press}>
          {account.initial}
        </button>
      )}
      <div className="relative flex h-4 w-32 shrink-0 rounded-full bg-fill-strong">
        <div className="h-4 rounded-full bg-ink" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

/** Where Sidebar has a heading, so that the signs under it stay at the same height. */
const GroupGap = ({ label }: { label: string }) => (
  <div className="h-33 shrink-0">
    <span className="sr-only">{label}</span>
  </div>
);

export type RailProps = {
  here: string;
  items: readonly NavItem[];
  channels?: readonly NavItem[];
  /** The same words as in Sidebar. Here they name the group, and keep the room that the heading takes there. */
  channelsLabel?: string;
  helpers?: readonly NavHelper[];
  helpersLabel?: string;
  account?: RailAccountProps['account'];
  navLabel?: string;
  onNavigate?: (href: string) => void;
  className?: string;
};

/** The left bar, folded. Each sign stays at the same height as in Sidebar. */
export const Rail = ({
  here,
  items,
  channels = [],
  channelsLabel,
  helpers = [],
  helpersLabel,
  account,
  navLabel,
  onNavigate,
  className = '',
}: RailProps) => {
  return (
    <nav
      data-part="rail"
      aria-label={navLabel}
      className={`relative flex w-64 shrink-0 flex-col items-center gap-2 pt-16 pb-14 ${className}`.trim()}
    >
      <div className="relative mb-6 flex h-40 shrink-0 items-center">
        <BrandMark size={26} />
      </div>
      {items.map((item) => (
        <RailRow
          key={item.id}
          icon={item.icon}
          label={item.label}
          href={item.href}
          isHere={here === item.href}
          hasUnread={Boolean(item.count && item.count > 0)}
          {...(onNavigate ? { onPress: () => onNavigate(item.href) } : {})}
        />
      ))}
      {channels.length > 0 && channelsLabel ? <GroupGap label={channelsLabel} /> : null}
      {channels.map((channel) => (
        <RailRow
          key={channel.id}
          icon={channel.icon}
          label={channel.label}
          href={channel.href}
          isHere={here === channel.href}
          hasUnread={Boolean(channel.count && channel.count > 0)}
          {...(onNavigate ? { onPress: () => onNavigate(channel.href) } : {})}
        />
      ))}
      {helpers.length > 0 && helpersLabel ? <GroupGap label={helpersLabel} /> : null}
      {helpers.map((helper) => (
        <div key={helper.id} className="relative flex h-40 shrink-0 items-center">
          <a
            href={helper.href}
            aria-label={helper.name}
            onClick={onNavigate ? () => onNavigate(helper.href) : undefined}
            className={`flex shrink-0 rounded-chip ${FOCUS_RING}`}
          >
            <HelperTile trade={helper.trade} size="small" />
          </a>
        </div>
      ))}
      <div className="min-w-0 flex-1" />
      {account ? <RailAccount account={account} /> : null}
    </nav>
  );
};
