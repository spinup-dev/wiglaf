import type { Hue } from './hues.ts';

export type CursorProps = {
  name: string;
  hue?: Hue;
  state?: 'moving' | 'resting';
};

const HUE_FILL: Record<Hue, string> = {
  coral: 'fill-coral',
  sky: 'fill-sky',
  mint: 'fill-mint',
  amber: 'fill-amber',
  pink: 'fill-pink',
  violet: 'fill-violet',
  own: 'fill-own',
};

const HUE_LABEL: Record<Hue, string> = {
  coral: 'bg-coral',
  sky: 'bg-sky',
  mint: 'bg-mint',
  amber: 'bg-amber',
  pink: 'bg-pink',
  violet: 'bg-violet',
  own: 'bg-own',
};

const Pointer = ({ hue }: { hue: Hue }) => (
  <svg viewBox="0 0 24 26" aria-hidden className="flex shrink-0 w-24 h-26">
    <path d="M4 3l17 9.5-7.4 1.8L9.8 22z" className={`${HUE_FILL[hue]} stroke-white`} strokeWidth="1.8" />
  </svg>
);

/** Where a helper or a person is pointing. */
export const Cursor = ({ name, hue = 'sky', state = 'moving' }: CursorProps) => {
  const isMoving = state === 'moving';
  const size = isMoving ? 'w-90 h-46' : 'w-30 h-30';
  return (
    <span className={`relative flex shrink-0 ${size}`}>
      <span className="absolute start-0 top-0 flex shrink-0 items-start">
        <Pointer hue={hue} />
        {isMoving ? (
          <span
            className={`relative flex shrink-0 mt-16 -ms-6 py-3 px-8 rounded-chip text-on-hue text-tiny font-semibold ${HUE_LABEL[hue]}`}
          >
            {name}
          </span>
        ) : null}
      </span>
    </span>
  );
};
