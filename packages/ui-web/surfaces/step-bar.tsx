import { HUE_BG, type Hue } from './motion.ts';

export type StepBarState = 'working' | 'asOf' | 'done';

export type StepBarProps = {
  done: number;
  of: number;
  hue: Hue;
  label: string;
  state?: StepBarState;
  className?: string;
};

/** How many steps of how many. */
export const StepBar = ({ done, of: total, hue, label, state = 'working', className = '' }: StepBarProps) => {
  const count = Math.max(1, Math.floor(total));
  const filledColor = state === 'done' ? 'bg-mint' : state === 'asOf' ? 'bg-ink-quiet' : HUE_BG[hue];
  const filledCount = state === 'done' ? count : Math.min(count, Math.max(0, Math.floor(done)));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={count}
      aria-valuenow={filledCount}
      className={`relative flex shrink-0 ${className}`.trim()}
    >
      <div className="relative flex flex-1 shrink-0 gap-4">
        {Array.from({ length: count }, (_, index) => {
          const isFilled = index < filledCount;
          return (
            <div
              key={index}
              className={`h-4 min-w-0 flex-1 rounded-full ${isFilled ? filledColor : 'bg-fill-strong'}`}
            />
          );
        })}
      </div>
    </div>
  );
};
