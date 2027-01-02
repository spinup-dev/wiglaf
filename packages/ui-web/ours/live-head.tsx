import { Button } from '../controls/index.ts';
import type { Act } from './act.ts';

export type LiveHeadProps = {
  title: string;
  sub?: string;
  /** When it formed, as the person reads a clock. */
  at: string;
  /** Why this screen came. While that's open, the same button closes it, and is the strong one. */
  why: Act & { isOpen?: boolean };
  keep: Act;
};

/** The head of a screen that formed by itself. */
export const LiveHead = ({ title, sub, at, why, keep }: LiveHeadProps) => (
  <header
    data-part="live-head"
    className="relative flex shrink-0 items-start gap-12 px-32 pt-26 text-ink max-narrow:flex-wrap"
  >
    <div className="relative flex min-w-0 flex-1 flex-col gap-6 max-narrow:basis-full">
      <h1 className="leading-110 wrap-anywhere text-display">{title}</h1>
      {sub ? (
        <p className="font-normal leading-145 tracking-(--text-body--letter-spacing) wrap-anywhere text-h3 text-ink-soft">
          {sub}
        </p>
      ) : null}
    </div>
    <span className="shrink-0 pt-9 font-mono leading-140 text-ink-quiet text-small">{at}</span>
    <Button label={why.label} kind={why.isOpen ? 'primary' : 'plain'} onPress={why.onPress} />
    <Button label={keep.label} onPress={keep.onPress} />
  </header>
);
