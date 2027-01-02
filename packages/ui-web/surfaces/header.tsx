import type { ReactNode } from 'react';

export type HeaderProps = {
  title: string;
  sub?: string;
  actions?: ReactNode;
  className?: string;
};

/** The title of a page, and what you can do there. */
export const Header = ({ title, sub, actions, className = '' }: HeaderProps) => (
  <header
    data-part="header"
    className={`relative flex h-68 flex-1 shrink-0 items-center gap-10 border-b border-line px-22 ${className}`.trim()}
  >
    <div className="relative flex min-w-0 flex-1 shrink-0 flex-col gap-1">
      <h1 className="m-0 text-h2 leading-120 text-ink">{title}</h1>
      {sub ? <p className="m-0 text-small leading-140 text-ink-quiet">{sub}</p> : null}
    </div>
    {actions}
  </header>
);
