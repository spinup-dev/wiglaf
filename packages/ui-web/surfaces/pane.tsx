import type { ReactNode } from 'react';

export type PaneProps = {
  side?: boolean;
  label: string;
  className?: string;
  children: ReactNode;
};

const BASE = 'relative flex shrink-0 flex-col overflow-hidden rounded-pane border border-line bg-pane text-ink';

/** A large surface of the page: the middle, or the side. */
export const Pane = ({ side = false, label, className = '', children }: PaneProps) => {
  const classes = `${BASE}${side ? ' w-320 gap-16 p-18' : ''} ${className}`.trim();
  if (side) {
    return (
      <aside data-part="pane" aria-label={label} className={classes}>
        {children}
      </aside>
    );
  }
  return (
    <section data-part="pane" aria-label={label} className={classes}>
      {children}
    </section>
  );
};
