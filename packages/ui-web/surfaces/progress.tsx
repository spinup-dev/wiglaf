import { HUE_BG, type Hue } from './motion.ts';

export type ProgressState = 'rest' | 'near' | 'full';

export type ProgressProps = {
  value: number;
  of: number;
  hue?: Hue;
  label: string;
  state?: ProgressState;
  className?: string;
};

const NEAR_SHARE = 0.8;

const stateOf = (ratio: number, explicit?: ProgressState): ProgressState => {
  if (explicit) return explicit;
  if (ratio >= 1) return 'full';
  if (ratio >= NEAR_SHARE) return 'near';
  return 'rest';
};

/** A share of a whole. */
export const Progress = ({ value, of: total, hue, label, state, className = '' }: ProgressProps) => {
  const ratio = total > 0 ? Math.min(1, Math.max(0, value / total)) : 0;
  const whole = total > 0 ? total : 1;
  const shown = stateOf(ratio, state);
  const fill = shown === 'full' ? 'bg-bad' : shown === 'near' ? 'bg-amber' : hue ? HUE_BG[hue] : 'bg-ink';

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={whole}
      aria-valuenow={Math.min(whole, Math.max(0, value))}
      className={`relative flex h-5 shrink-0 overflow-hidden rounded-full bg-fill-strong ${className}`.trim()}
    >
      <div className={`h-5 rounded-full ${fill}`} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
};
