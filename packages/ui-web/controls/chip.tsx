import { FOCUS, PRESS } from './focus.ts';
import { HUE_CHIP, type Hue } from './hues.ts';

export type ChipProps = {
  label: string;
  hue?: Hue;
  dot?: boolean;
  /** For one that stays chosen until it's pressed again. Leave it out for a thing to say next. */
  isChosen?: boolean;
  isDisabled?: boolean;
  move?: string;
  /** Without it, it's only a label. */
  onPress?: () => void;
};

const Dot = ({ hue }: { hue: Hue | undefined }) => (
  <span aria-hidden className={`flex size-6 shrink-0 rounded-full ${hue ? HUE_CHIP[hue].dot : 'bg-ink-quiet'}`} />
);
/** One that can be chosen always has its line, in its own color until then. So nothing beside it moves. */
const lineOf = (isChosen: boolean | undefined): string => {
  if (isChosen === undefined) return 'text-ink-soft';
  return isChosen ? 'border-picked border-ink text-ink' : 'border-picked border-fill-strong text-ink-soft';
};

/** A short label, or a thing to say next. */
export const Chip = ({ label, hue, dot = false, isChosen, isDisabled = false, move, onPress }: ChipProps) => {
  const inside = (
    <>
      {dot ? <Dot hue={hue} /> : null}
      {label}
    </>
  );
  const box = 'relative flex shrink-0 items-center gap-6 whitespace-nowrap text-small font-medium';
  if (!onPress)
    return (
      <span
        data-part="chip"
        data-move={move}
        className={`${box} h-26 rounded-chip px-10 ${hue ? HUE_CHIP[hue].box : 'bg-fill-strong text-ink-soft'}`}
      >
        {inside}
      </span>
    );
  return (
    <button
      type="button"
      data-part="chip"
      data-move={move}
      aria-pressed={isChosen}
      disabled={isDisabled}
      onClick={onPress}
      className={`${box} h-36 rounded-button bg-fill-strong px-12 hover:bg-fill-hover disabled:pointer-events-none disabled:opacity-50 ${PRESS} ${FOCUS} ${lineOf(isChosen)}`}
    >
      {inside}
    </button>
  );
};
