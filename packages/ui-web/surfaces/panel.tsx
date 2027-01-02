import type { ReactNode } from 'react';
import { FOCUS_RING } from './focus.ts';

export type PanelProps = {
  href?: string;
  isChosen?: boolean;
  isDisabled?: boolean;
  onPress?: () => void;
  className?: string;
  children: ReactNode;
};

const BASE =
  'relative flex shrink-0 flex-col overflow-hidden rounded-panel bg-panel shadow-rest text-start text-ink transition-all time-leave ease-press';

const borderClass = (isChosen: boolean, isInteractive: boolean, isDisabled: boolean): string => {
  if (isChosen) return 'border-picked border-ink';
  return isInteractive && !isDisabled ? 'border border-line hover:border-line-strong' : 'border border-line';
};

const stateClass = (isDisabled: boolean, isInteractive: boolean): string => {
  if (isDisabled) return 'opacity-50 pointer-events-none';
  return isInteractive ? `active:scale-97 ${FOCUS_RING} focus-visible:shadow-none cursor-pointer` : '';
};

/** A solid card with a line around it. */
export const Panel = ({
  href,
  isChosen = false,
  isDisabled = false,
  onPress,
  className = '',
  children,
}: PanelProps) => {
  const isInteractive = Boolean(href || onPress);
  const classes =
    `${BASE} ${borderClass(isChosen, isInteractive, isDisabled)} ${stateClass(isDisabled, isInteractive)} ${className}`.trim();

  if (href && !isDisabled) {
    return (
      <a
        href={href}
        data-part="panel"
        aria-current={isChosen ? 'true' : undefined}
        onClick={onPress}
        className={classes}
      >
        {children}
      </a>
    );
  }
  if (onPress) {
    return (
      <button
        type="button"
        data-part="panel"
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
    <div data-part="panel" aria-disabled={isDisabled || undefined} className={classes}>
      {children}
    </div>
  );
};
