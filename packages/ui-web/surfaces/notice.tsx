import type { IconName } from '@app/tokens/web';
import type { ReactNode } from 'react';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';

export type NoticeTone = 'info' | 'waiting' | 'bad';

export type NoticeProps = {
  tone?: NoticeTone;
  text: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
  className?: string;
};

const TONE: Record<NoticeTone, { box: string; icon: IconName; iconTone: string }> = {
  info: { box: 'bg-fill-strong', icon: 'refresh', iconTone: 'text-ink' },
  waiting: { box: 'bg-fill-strong', icon: 'wifi-off', iconTone: 'text-ink' },
  bad: { box: 'bg-bad-fill', icon: 'warning', iconTone: 'text-bad' },
};

/** A line over a page: offline, paused, a new version. */
export const Notice = ({ tone = 'info', text, icon, actionLabel, onAction, action, className = '' }: NoticeProps) => {
  const spec = TONE[tone];
  const hasAction = Boolean(action || (actionLabel && onAction));
  const padding = hasAction ? 'ps-14 pe-6' : 'px-14';

  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      data-part="notice"
      className={`relative flex min-h-44 shrink-0 items-center gap-10 rounded-button text-ink ${spec.box} ${padding} ${className}`.trim()}
    >
      <span className={`flex shrink-0 ${spec.iconTone}`}>
        <Icon name={icon ?? spec.icon} size={17} />
      </span>
      <span className="min-w-0 flex-1 text-ui leading-140 text-ink">{text}</span>
      {action != null ? (
        action
      ) : actionLabel && onAction ? (
        <button
          type="button"
          data-part="button"
          onClick={onAction}
          className={`relative flex h-32 shrink-0 items-center justify-center gap-7 rounded-button bg-panel px-14 text-ui font-semibold text-ink transition-colors time-leave ease-press hover:bg-fill active:scale-97 ${FOCUS_RING}`}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
};
