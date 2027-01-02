export type PersonProps = {
  name: string;
  picture?: string;
  /** Stable color from an id. */
  id?: string;
  tone?: 1 | 2 | 3 | 4 | 5;
  state?: 'rest' | 'away' | 'typing';
  move?: string;
};

const TONES = {
  1: 'bg-person-1',
  2: 'bg-person-2',
  3: 'bg-person-3',
  4: 'bg-person-4',
  5: 'bg-person-5',
} as const;

const toneOf = (seed: string): 1 | 2 | 3 | 4 | 5 => {
  let sum = 0;
  for (const char of seed) sum += char.codePointAt(0) ?? 0;
  return ((sum % 5) + 1) as 1 | 2 | 3 | 4 | 5;
};
const initialOf = (name: string): string => [...name.trim()][0]?.toUpperCase() ?? '';

/** Someone, in a circle. */
export const Person = ({ name, picture, id, tone, state = 'rest', move }: PersonProps) => {
  const which = tone ?? toneOf(id ?? name);
  const dim = state === 'away' ? 'opacity-50' : '';
  const circle = `items-center justify-center rounded-full text-white text-tiny font-semibold ${TONES[which]}`;
  const dot =
    state === 'typing' ? (
      <span
        aria-hidden
        className="absolute -end-2 -bottom-2 flex size-10 shrink-0 rounded-full bg-mint border-2 border-pane"
      />
    ) : null;
  if (!picture && which !== 1)
    return (
      <span className={`relative flex shrink-0 size-28 ${circle} ${dim}`} data-move={move}>
        {initialOf(name)}
        {dot}
      </span>
    );
  const face = picture ? (
    <img src={picture} alt={name} className="relative flex shrink-0 size-28 rounded-full object-cover" />
  ) : (
    <span className={`relative flex shrink-0 size-28 ${circle}`}>{initialOf(name)}</span>
  );
  return (
    <span className={`relative flex shrink-0 size-28 ${dim}`} data-move={move}>
      {face}
      {dot}
    </span>
  );
};
