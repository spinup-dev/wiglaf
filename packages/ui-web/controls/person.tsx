import { initialOf } from './company.tsx';
import { useUnlessGone } from './gone.ts';

export type PersonProps = {
  name: string;
  picture?: string;
  /** Who it is. It gives the color, so that stays the same when the name changes. */
  id?: string;
  /** One of the five colors, when something else has already picked it. */
  tone?: 1 | 2 | 3 | 4 | 5;
  state?: 'rest' | 'away' | 'typing';
  /** What a screen reader says, such as that someone is writing. The name, without it. */
  label?: string;
};

const TONES = ['bg-person-1', 'bg-person-2', 'bg-person-3', 'bg-person-4', 'bg-person-5'] as const;
const toneOf = (who: string): number => [...who].reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0);

/** Someone, in a circle. */
export const Person = ({ name, picture, id = name, tone, state = 'rest', label = name }: PersonProps) => {
  const color = TONES[(tone ? tone - 1 : toneOf(id)) % TONES.length];
  const shown = useUnlessGone(picture);
  const circle = shown.picture ? (
    <img
      src={shown.picture}
      alt={label}
      onError={shown.onError}
      className="relative flex size-28 shrink-0 rounded-full object-cover"
    />
  ) : (
    <span
      role="img"
      aria-label={label}
      className={`relative flex size-28 shrink-0 items-center justify-center rounded-full font-semibold text-tiny text-white ${color}`}
    >
      {initialOf(name)}
    </span>
  );
  if (state === 'rest') return circle;
  return (
    <span className={`relative flex size-28 shrink-0 ${state === 'away' ? 'opacity-50' : ''}`}>
      {circle}
      {state === 'typing' ? (
        <span aria-hidden className="absolute -end-2 -bottom-2 size-10 rounded-full border-2 border-pane bg-mint" />
      ) : null}
    </span>
  );
};
