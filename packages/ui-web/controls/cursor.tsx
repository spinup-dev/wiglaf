import type { Hue } from './hues.ts';

export type CursorProps = {
  name: string;
  hue?: Hue;
  state?: 'moving' | 'resting';
};

const COLORS: Record<Hue, { arrow: string; label: string }> = {
  coral: { arrow: 'fill-coral', label: 'bg-coral' },
  sky: { arrow: 'fill-sky', label: 'bg-sky' },
  mint: { arrow: 'fill-mint', label: 'bg-mint' },
  amber: { arrow: 'fill-amber', label: 'bg-amber' },
  pink: { arrow: 'fill-pink', label: 'bg-pink' },
  violet: { arrow: 'fill-violet', label: 'bg-violet' },
  own: { arrow: 'fill-own', label: 'bg-own' },
};

/** Where a helper or a person is pointing. Its name goes away while it rests, and a screen reader still says it. */
export const Cursor = ({ name, hue = 'sky', state = 'moving' }: CursorProps) => {
  const isMoving = state === 'moving';
  const { arrow, label } = COLORS[hue];
  return (
    <span
      role="img"
      aria-label={name}
      className={`relative flex shrink-0 items-start ${isMoving ? 'h-46 min-w-90' : 'size-30'}`}
    >
      <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden className="shrink-0">
        <path d="M4 3l17 9.5-7.4 1.8L9.8 22z" className={`stroke-white ${arrow}`} strokeWidth="1.8" />
      </svg>
      {isMoving ? (
        <span
          className={`-ms-6 relative mt-16 flex shrink-0 whitespace-nowrap rounded-chip px-8 py-3 font-semibold text-on-hue text-tiny ${label}`}
        >
          {name}
        </span>
      ) : null}
    </span>
  );
};
