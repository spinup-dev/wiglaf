import { transition } from '@app/tokens';
import { motion, useReducedMotion } from 'motion/react';
import { Children, type ReactNode, useLayoutEffect, useRef } from 'react';
import { FOCUS } from '../controls/focus.ts';
import { Icon } from '../controls/index.ts';
import { ofMotion, orInstant } from '../controls/motion.ts';

export type SaidState =
  | { kind: 'sent' }
  /** It's on its way out, and looks so. */
  | { kind: 'sending'; label: string }
  /** More words are coming. */
  | { kind: 'streaming' }
  | { kind: 'stopped'; label: string }
  /** A press on the line tries again. */
  | { kind: 'failed'; label: string; onRetry: () => void };

export type SaidProps = {
  /** Your own words stand in a soft box at the end of the line. What anyone else says stands on the page. */
  by: 'you' | 'other';
  state?: SaidState;
  /** A text shows letter for letter, whatever it holds: no HTML, no links, no pictures. Anything richer the caller draws itself. */
  children: ReactNode;
};

const FIRST = transition('answerComes', 'word0', 'opacity');
const EACH = transition('answerComes', 'word1', 'opacity').delay - FIRST.delay;
const WORD = /(\s+)/;

/** Each word comes in where it will stay. A word that has come stands still, also when its last letters come after it. */
const ComingWords = ({ text }: { text: string }) => {
  const isReduced = useReducedMotion();
  const shown = useRef(0);
  const words = text.split(WORD);
  const before = shown.current;
  useLayoutEffect(() => {
    shown.current = words.length;
  });
  return words.map((word, index) => {
    if (index % 2 === 1 || word === '') return word;
    const turn = Math.max(0, (index - before) / 2);
    const comes = { ...FIRST, delay: turn * EACH };
    return (
      <motion.span
        key={index}
        data-move={`word${index / 2}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={orInstant(ofMotion(comes), isReduced)}
      >
        {word}
      </motion.span>
    );
  });
};

/** A text may come in pieces, as `{name} {line}` does. Together they are one. */
const textOf = (children: ReactNode): string | undefined => {
  const pieces = Children.toArray(children);
  return pieces.every((piece) => typeof piece === 'string' || typeof piece === 'number') ? pieces.join('') : undefined;
};
const Words = ({ isComing, children }: { isComing: boolean; children: ReactNode }) => {
  const text = textOf(children);
  if (text === undefined) return children;
  return (
    <p className="min-w-0 whitespace-pre-wrap leading-[inherit] wrap-anywhere">
      {isComing ? <ComingWords text={text} /> : text}
    </p>
  );
};

const NOTE = 'leading-140 font-normal text-tiny wrap-anywhere';
const Note = ({ state }: { state: SaidState }) => {
  if (state.kind === 'sent' || state.kind === 'streaming') return null;
  if (state.kind !== 'failed') return <p className={`${NOTE} text-ink-quiet`}>{state.label}</p>;
  return (
    <button
      type="button"
      onClick={state.onRetry}
      className={`relative flex max-w-full items-center gap-6 rounded-mark text-start text-bad after:absolute after:-inset-6 ${FOCUS}`}
    >
      <Icon name="warning" size={14} />
      <span className={`min-w-0 ${NOTE}`}>{state.label}</span>
    </button>
  );
};

/** What somebody said: your own words in a soft box, the answers on the page. */
export const Said = ({ by, state = { kind: 'sent' }, children }: SaidProps) => {
  const words = <Words isComing={state.kind === 'streaming'}>{children}</Words>;
  if (by === 'you')
    return (
      <div className="relative flex max-w-full shrink-0 flex-col items-end gap-4 self-end text-ink">
        <div
          data-part="said"
          className={`relative flex max-w-[min(400px,100%)] shrink-0 flex-col rounded-button rounded-ee-mark bg-bubble px-15 py-10 leading-145 transition-opacity time-leave ease-press text-body ${state.kind === 'sending' ? 'opacity-70' : ''}`}
        >
          {words}
        </div>
        <Note state={state} />
      </div>
    );
  return (
    <div aria-busy={state.kind === 'streaming'} className="relative flex min-w-0 shrink-0 flex-col items-start gap-6">
      <div className="relative flex w-full flex-col gap-8 leading-150 text-ink-soft text-body">{words}</div>
      <Note state={state} />
    </div>
  );
};
