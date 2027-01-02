import { HUE_CHIP, type Hue } from './hues.ts';

export type ChipProps = {
  label: string;
  hue?: Hue;
  dot?: boolean;
  isChosen?: boolean;
  isDisabled?: boolean;
  move?: string;
  onPress?: () => void;
};

/** A short label, or a thing to say next. */
export const Chip = ({ label, hue, dot = false, isChosen, isDisabled = false, move, onPress }: ChipProps) => {
  const isInteractive = onPress !== undefined || isChosen !== undefined || isDisabled;
  const dotEl = dot ? (
    <span
      aria-hidden
      className={`relative flex shrink-0 size-6 rounded-full ${hue ? HUE_CHIP[hue].dot : 'bg-ink-quiet'}`}
    />
  ) : null;

  if (!isInteractive) {
    const tone = hue ? HUE_CHIP[hue].box : 'bg-fill-strong text-ink-soft';
    return (
      <span
        data-part="chip"
        data-move={move}
        className={`relative flex shrink-0 h-26 px-10 rounded-chip items-center gap-6 text-small font-medium ${tone}`}
      >
        {dotEl}
        {label}
      </span>
    );
  }

  const chosen = isChosen ? 'border-picked border-ink text-ink' : 'border-fill-strong text-ink-soft';
  return (
    <button
      type="button"
      data-part="chip"
      data-move={move}
      aria-pressed={isChosen}
      disabled={isDisabled}
      onClick={onPress}
      className={`relative flex shrink-0 h-36 px-12 rounded-button items-center gap-6 bg-fill-strong text-small font-medium hover:bg-fill-hover active:scale-97 focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 transition-all time-swap ease-press ${chosen}`}
    >
      {dotEl}
      {label}
    </button>
  );
};
