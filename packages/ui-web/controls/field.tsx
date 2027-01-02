import { transition } from '@app/tokens';
import { type CSSProperties, useId, useRef } from 'react';
import { Icon } from './icon.tsx';

export type FieldKind = 'text' | 'number' | 'date' | 'secret';

export type FieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  hint?: string;
  /** Pass an empty string to keep the animated error slot mounted while valid, or omit when unused. */
  error?: string;
  lines?: number;
  kind?: FieldKind;
  size?: 'normal' | 'main';
  isDisabled?: boolean;
  /** Adds data-move="field" and data-move="why" for motion checks. */
  isTracked?: boolean;
  className?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
};

const INPUT_TYPE: Record<FieldKind, string> = {
  text: 'text',
  number: 'number',
  date: 'date',
  secret: 'password',
};

const WHY_DELAY = transition('fieldWrong', 'why', 'opacity', 0).delay;

const fieldStyle = (hasError: boolean): CSSProperties => ({
  transitionProperty: 'border-color',
  transitionDuration: hasError ? 'var(--time-swap)' : 'var(--time-tap)',
  transitionTimingFunction: 'var(--ease-press)',
});

const whyStyle = (hasError: boolean): CSSProperties => ({
  transitionProperty: 'height, opacity',
  transitionDuration: hasError ? 'var(--time-press), var(--time-swap)' : 'var(--time-press), var(--time-tap)',
  transitionTimingFunction: 'var(--ease-arrive), var(--ease-press)',
  transitionDelay: hasError ? `0ms, ${WHY_DELAY}ms` : '0ms, 0ms',
});

const controlClassOf = (lines: number, size: 'normal' | 'main', hasError: boolean): string => {
  const height =
    lines > 1
      ? 'py-8 text-ui font-normal! leading-140 resize-none'
      : size === 'main'
        ? 'h-48 py-0 text-body font-normal! leading-140'
        : 'h-36 pt-0 pb-2 text-ui font-normal! leading-140';
  const border = hasError
    ? 'border border-bad focus:border-picked focus:border-bad'
    : 'border border-line focus:border-picked focus:border-ink';
  return `relative flex shrink-0 w-full rounded-button bg-fill px-14 text-ink placeholder:text-ink-quiet placeholder:opacity-100 focus:outline-none disabled:pointer-events-none ${height} ${border}`;
};

type NoteProps = {
  id: string;
  error: string | undefined;
  shownError: string;
  hint: string | undefined;
  isTracked: boolean;
};

const FieldNote = ({ id, error, shownError, hint, isTracked }: NoteProps) => {
  const hasError = Boolean(error);
  if (error !== undefined) {
    const openHeight = isTracked ? 'h-22 opacity-100' : 'opacity-100';
    return (
      <div
        id={id}
        role={hasError ? 'alert' : undefined}
        data-move={isTracked ? 'why' : undefined}
        style={whyStyle(hasError)}
        className={`relative flex shrink-0 items-center gap-6 overflow-hidden text-bad ${
          hasError ? openHeight : 'h-0 opacity-0'
        }`}
      >
        <Icon name="warning" size={14} />
        <span className="leading-140 text-bad text-small font-normal">{shownError}</span>
      </div>
    );
  }
  return hint ? (
    <span id={id} className="relative flex shrink-0 leading-140 text-ink-quiet text-small font-normal">
      {hint}
    </span>
  ) : null;
};

/** One line, or a few, that you fill in. */
export const Field = ({
  label,
  value,
  placeholder,
  hint,
  error,
  lines = 1,
  kind = 'text',
  size = 'normal',
  isDisabled = false,
  isTracked = false,
  className = 'w-320',
  onChange,
  onBlur,
}: FieldProps) => {
  const id = useId();
  const noteId = `${id}-note`;
  const lastError = useRef(error ?? '');
  if (error) lastError.current = error;
  const hasError = Boolean(error);
  const shared = {
    id,
    value,
    placeholder,
    disabled: isDisabled,
    'aria-invalid': hasError || undefined,
    'aria-describedby': error !== undefined || hint ? noteId : undefined,
    'data-part': 'field',
    'data-move': isTracked ? 'field' : undefined,
    style: fieldStyle(hasError),
    onBlur,
    className: controlClassOf(lines, size, hasError),
  };

  return (
    <div className={`relative flex shrink-0 flex-col gap-7 ${className} ${isDisabled ? 'opacity-50' : ''}`}>
      <label htmlFor={id} className="relative flex shrink-0 leading-140 text-ui font-medium text-ink">
        {label}
      </label>
      {lines > 1 ? (
        <textarea {...shared} rows={lines} onChange={(event) => onChange?.(event.target.value)} />
      ) : (
        <input {...shared} type={INPUT_TYPE[kind]} onChange={(event) => onChange?.(event.target.value)} />
      )}
      <FieldNote id={noteId} error={error} shownError={error || lastError.current} hint={hint} isTracked={isTracked} />
    </div>
  );
};
