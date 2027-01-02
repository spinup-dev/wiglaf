import { transition } from '@app/tokens';
import { type CSSProperties, useId, useRef } from 'react';
import { Icon } from './icon.tsx';

export type FieldKind = 'text' | 'number' | 'date' | 'secret';
type Common = {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  /** What's wrong, said once the person has left the field or pressed the button, and never while they type. It takes the place of the hint. */
  error?: string;
  size?: 'normal' | 'main';
  isDisabled?: boolean;
  className?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
};
/** Only words have several lines. A box of several lines can't hide what's in it, so a secret never gets one. */
export type FieldProps = Common &
  ({ kind?: 'text'; lines?: number } | { kind: Exclude<FieldKind, 'text'>; lines?: never });

const KINDS = {
  text: { type: 'text' },
  number: { type: 'text', inputMode: 'decimal' },
  date: { type: 'date' },
  secret: { type: 'password' },
} as const satisfies Record<FieldKind, { type: string; inputMode?: 'decimal' }>;
/** A browser lays its own blue over a field that it fills in, and nothing may take that away. So it's cut to the shape of the letters, and our ground is drawn over it as an inner line that's wider than any field is high. */
const FILLED_IN =
  'autofill:bg-clip-text autofill:inset-ring-fill autofill:inset-ring-48 autofill:caret-ink autofill:[-webkit-text-fill-color:var(--ink)]';
/** A browser sets the letters of a small field a pixel lower than those of a box. Two below lift them to their place. */
const SIZES = { normal: 'h-36 pb-2 text-ui', main: 'h-48 text-body' };

const [OPENS, SAYS, SHUTS, GOES] = [
  transition('fieldWrong', 'why', 'h', 0),
  transition('fieldWrong', 'why', 'opacity', 0),
  transition('fieldWrong', 'why', 'h', 1),
  transition('fieldWrong', 'why', 'opacity', 1),
];
const inMs = (box: number, words: number): string => `${box}ms, ${box}ms, ${words}ms`;
/** The reason opens under the field and then can be read. When it's right again, the words go first. */
const whyMoves = (isWrong: boolean): CSSProperties => {
  const [box, words] = isWrong ? [OPENS, SAYS] : [SHUTS, GOES];
  return {
    transitionProperty: 'grid-template-rows, margin-top, opacity',
    transitionDuration: inMs(box.duration, words.duration),
    transitionDelay: isWrong ? inMs(box.delay, words.delay) : inMs(0, 0),
    transitionTimingFunction: 'var(--ease-arrive), var(--ease-arrive), var(--ease-press)',
  };
};

const Why = ({ id, error }: { id: string; error: string | undefined }) => {
  const last = useRef('');
  if (error) last.current = error;
  return (
    <div
      id={id}
      role="alert"
      aria-hidden={!error}
      data-move="why"
      style={whyMoves(Boolean(error))}
      className={`grid shrink-0 ${error ? 'mt-3 grid-rows-[1fr] opacity-100' : 'mt-0 grid-rows-[0fr] opacity-0'}`}
    >
      <div className="min-h-0 overflow-hidden">
        {last.current ? (
          <div className="flex items-start gap-6 pt-4 text-bad">
            <span className="flex h-18 shrink-0 items-center">
              <Icon name="warning" size={14} />
            </span>
            <span className="min-w-0 font-normal leading-140 text-small">{last.current}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** One line, or a few, that you fill in. */
export const Field = ({
  label,
  hint,
  error,
  lines = 1,
  kind = 'text',
  size = 'normal',
  isDisabled = false,
  className = 'w-320',
  onChange,
  ...own
}: FieldProps) => {
  const id = useId();
  const said = [error && `${id}-why`, hint && !error && `${id}-hint`].filter(Boolean).join(' ');
  const field = {
    ...own,
    id,
    disabled: isDisabled,
    'aria-invalid': Boolean(error),
    'aria-describedby': said || undefined,
    'data-part': 'field',
    'data-move': 'field',
    onChange: (event: { target: { value: string } }) => onChange?.(event.target.value),
    className: `block w-full shrink-0 rounded-button border bg-fill px-14 font-normal text-ink leading-140 outline-hidden transition-[border-color] ease-press placeholder:text-ink-quiet placeholder:opacity-100 focus:border-picked focus:border-ink ${error ? 'border-bad time-swap' : 'border-line time-tap'}`,
  };
  return (
    <div className={`relative flex shrink-0 flex-col text-ink ${isDisabled ? 'opacity-50' : ''} ${className}`}>
      <label htmlFor={id} className="mb-7 shrink-0 font-medium leading-140 text-ui">
        {label}
      </label>
      {kind === 'text' && lines > 1 ? (
        <textarea {...field} rows={lines} className={`${field.className} resize-none py-8 text-ui`} />
      ) : (
        <input {...field} {...KINDS[kind]} className={`${field.className} ${FILLED_IN} ${SIZES[size]}`} />
      )}
      <Why id={`${id}-why`} error={error} />
      {hint && !error ? (
        <span id={`${id}-hint`} className="mt-7 shrink-0 font-normal leading-140 text-ink-quiet text-small">
          {hint}
        </span>
      ) : null}
    </div>
  );
};
