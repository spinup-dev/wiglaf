import { Icon } from '../controls/index.ts';
import { HUE_BG, HUE_TINT, type Hue } from './motion.ts';

export type StepState = 'done' | 'now' | 'next' | 'stopped';

export type StepProps = {
  title: string;
  sub?: string;
  hue: Hue;
  state: StepState;
  className?: string;
};

const StepDot = ({ state, hue }: { state: StepState; hue: Hue }) => {
  const base = 'relative mt-1 flex h-20 w-20 shrink-0 items-center justify-center rounded-full';
  switch (state) {
    case 'done':
      return (
        <span className={`${base} bg-mint-tint text-mint-text`}>
          <Icon name="check" size={13} />
        </span>
      );
    case 'now':
      return (
        <span className={`${base} ${HUE_TINT[hue]}`}>
          <span className={`h-8 w-8 rounded-full ${HUE_BG[hue]}`} />
        </span>
      );
    case 'next':
      return <span className={`${base} border-picked border-line-strong`} />;
    case 'stopped':
      return (
        <span className={`${base} bg-coral-tint text-coral-text`}>
          <Icon name="hand" size={12} />
        </span>
      );
  }
};

const TITLE_TONE: Record<StepState, string> = {
  done: 'text-ink',
  now: 'font-semibold text-ink',
  next: 'text-ink-quiet',
  stopped: 'font-semibold text-ink',
};

/** One step of a piece of work. */
export const Step = ({ title, sub, hue, state, className = '' }: StepProps) => (
  <div data-part="step" className={`relative flex shrink-0 gap-11 ${className}`.trim()}>
    <StepDot state={state} hue={hue} />
    <div className={`relative flex min-w-0 flex-1 shrink-0 flex-col ${state === 'stopped' ? '' : 'gap-1'}`.trim()}>
      <span className={`text-ui leading-140 ${TITLE_TONE[state]}`}>{title}</span>
      {sub ? <span className="text-small leading-140 text-ink-quiet">{sub}</span> : null}
    </div>
  </div>
);
