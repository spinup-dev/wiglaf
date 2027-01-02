import type { ReactNode } from 'react';
import { FOCUS_RING } from './focus.ts';

export type RowProps = {
  lead?: ReactNode | undefined;
  title: string;
  sub?: string | undefined;
  end?: ReactNode | undefined;
  href?: string;
  size?: 'normal' | 'small';
  isChosen?: boolean;
  isUnread?: boolean;
  isDisabled?: boolean;
  onPress?: () => void;
  className?: string;
};

const normalTone = (isChosen: boolean, isInteractive: boolean): string => {
  if (isChosen) return 'border-transparent bg-fill-strong';
  if (isInteractive)
    return 'border-line hover:bg-fill hover:border-transparent active:bg-fill-strong active:border-transparent cursor-pointer';
  return 'border-line';
};

const smallTone = (isChosen: boolean, isInteractive: boolean): string => {
  if (isChosen) return 'bg-fill-strong';
  return isInteractive ? 'hover:bg-fill active:bg-fill-strong cursor-pointer' : '';
};

const DISABLED = 'pointer-events-none relative flex shrink-0 opacity-50';

type RowBodyProps = {
  size: RowProps['size'];
  lead?: ReactNode | undefined;
  title: string;
  sub?: string | undefined;
  end?: ReactNode | undefined;
  isUnread: boolean;
};

const RowBody = ({ size, lead, title, sub, end, isUnread }: RowBodyProps) => {
  if (size === 'small') {
    return (
      <>
        {lead}
        <span className="min-w-0 flex-1 truncate text-ui leading-140 text-ink">{title}</span>
        {end}
      </>
    );
  }
  return (
    <>
      {lead}
      <span className="relative flex min-w-0 flex-1 shrink-0 flex-col gap-1">
        <span className="text-row leading-140 text-ink">{title}</span>
        {sub ? <span className="text-small leading-140 text-ink-quiet">{sub}</span> : null}
      </span>
      {isUnread || end ? (
        <span className="relative flex shrink-0 items-center gap-10">
          {isUnread ? <span aria-hidden className="h-9 w-9 shrink-0 rounded-full bg-coral" /> : null}
          {end}
        </span>
      ) : null}
    </>
  );
};

type RowElementProps = {
  href?: string | undefined;
  isChosen: boolean;
  isDisabled: boolean;
  onPress?: (() => void) | undefined;
  classes: string;
  children: ReactNode;
};

const RowElement = ({ href, isChosen, isDisabled, onPress, classes, children }: RowElementProps) => {
  if (href && !isDisabled) {
    return (
      <a href={href} data-part="row" aria-current={isChosen ? 'true' : undefined} onClick={onPress} className={classes}>
        {children}
      </a>
    );
  }
  if (onPress) {
    return (
      <button
        type="button"
        data-part="row"
        disabled={isDisabled}
        aria-pressed={isChosen || undefined}
        onClick={onPress}
        className={classes}
      >
        {children}
      </button>
    );
  }
  return (
    <div data-part="row" aria-disabled={isDisabled || undefined} className={classes}>
      {children}
    </div>
  );
};

/** A line in a list: a sign, a name, a line under it, something at the end. */
export const Row = ({
  lead,
  title,
  sub,
  end,
  href,
  size = 'normal',
  isChosen = false,
  isUnread = false,
  isDisabled = false,
  onPress,
  className = '',
}: RowProps) => {
  const isSmall = size === 'small';
  const isInteractive = Boolean(href || onPress) && !isDisabled;
  const base = isSmall
    ? `relative flex h-34 shrink-0 items-center gap-10 rounded-chip px-10 text-start text-ink transition-colors time-leave ease-press ${FOCUS_RING}`
    : `relative flex min-h-58 min-w-0 flex-1 shrink-0 items-center gap-12 rounded-chip border-b px-10 py-9 text-start text-ink transition-colors time-leave ease-press ${FOCUS_RING}`;
  const tone = isSmall ? smallTone(isChosen, isInteractive) : normalTone(isChosen, isInteractive);
  const element = (classes: string) => (
    <RowElement href={href} isChosen={isChosen} isDisabled={isDisabled} onPress={onPress} classes={classes.trim()}>
      <RowBody size={size} lead={lead} title={title} sub={sub} end={end} isUnread={isUnread} />
    </RowElement>
  );
  if (!isDisabled) return element(`${base} ${tone} ${className}`);
  // As drawn, the box around it is what fades, so the row keeps its own colors.
  return (
    <div className={`${DISABLED} ${isSmall ? '' : 'min-w-0 flex-1'} ${className}`.trim()}>
      {element(`${base} ${tone} min-w-0 flex-1`)}
    </div>
  );
};
