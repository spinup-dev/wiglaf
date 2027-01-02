import type { ReactNode } from 'react';
import { HUE_BG, type Hue } from './motion.ts';

export type SpentState = 'rest' | 'near' | 'stopped';

export type SpentProps = {
  spent: number;
  limit: number;
  title: string;
  amountText: string;
  note?: string;
  state?: SpentState;
  hue?: Hue;
  actions?: ReactNode;
  className?: string;
};

const NEAR_SHARE = 0.8;

const resolvedState = (ratio: number, explicit?: SpentState): SpentState => {
  if (explicit) return explicit;
  if (ratio >= 1) return 'stopped';
  if (ratio >= NEAR_SHARE) return 'near';
  return 'rest';
};

/** What a piece of work has cost, and where it stops. */
export const Spent = ({
  spent,
  limit,
  title,
  amountText,
  note,
  state,
  hue = 'amber',
  actions,
  className = '',
}: SpentProps) => {
  const ratio = limit > 0 ? Math.min(1, Math.max(0, spent / limit)) : 0;
  const shown = resolvedState(ratio, state);
  const isStopped = shown === 'stopped';
  const corner = isStopped ? 'rounded-button' : 'rounded-tile';
  const barColor = shown === 'near' ? 'bg-amber' : HUE_BG[hue];

  return (
    <div className={`relative flex shrink-0 flex-col gap-9 bg-fill p-14 ${corner} ${className}`.trim()}>
      <div className="relative flex shrink-0 justify-between text-small">
        <span className={`leading-140 ${isStopped ? 'font-semibold text-ink' : 'text-ink-quiet'}`}>{title}</span>
        <span className="font-mono font-medium leading-140 text-ink">{amountText}</span>
      </div>
      {isStopped ? (
        <div className="h-5 w-full shrink-0 rounded-full bg-bad" />
      ) : (
        <div className="relative flex h-5 w-full shrink-0 rounded-full bg-fill-strong">
          <div className={`h-5 rounded-full ${barColor}`} style={{ width: `${ratio * 100}%` }} />
        </div>
      )}
      {isStopped && actions ? (
        <div className="relative flex shrink-0 gap-8 pt-3">{actions}</div>
      ) : note ? (
        <span className="text-small leading-140 text-ink-quiet">{note}</span>
      ) : null}
    </div>
  );
};
