import { transition } from '@app/tokens';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ChangeEvent, KeyboardEvent, Ref } from 'react';
import { ofMotion, orInstant } from '../controls/motion.ts';

/** What stands between the words and the arrow. */
export type Beside = 'nothing' | 'talk' | 'stop';
export type Layout = 'line' | 'tall';

/** The field lies over the whole box, so a press anywhere in it begins to write, and its line is the line of the box.
 *  Its words stand exactly on those of the copy below it, which gives the box its height. */
const SPACE = {
  line: {
    copy: 'py-12.5',
    field: 'rounded-tile ps-41 pb-13.5',
    alone: 'pt-13.5',
    under: 'pt-14.5',
    end: { nothing: 'pe-52', talk: 'pe-80', stop: 'pe-96' },
  },
  tall: {
    copy: '',
    field: 'rounded-panel ps-17 pe-13 pb-61',
    alone: 'pt-15',
    under: 'pt-16',
    end: { nothing: '', talk: '', stop: '' },
  },
} as const;
/** Under files the line goes on around those. The one above the words lies hidden behind them. */
const ALONE = '-inset-1';
const UNDER = '-inset-x-1 -top-2 -bottom-1 rounded-t-none';
/** The same line as a field of the kit has. It's an outline, which takes no room: a browser rounds a border, and the words would move. */
const LINE =
  'outline-(length:--border-width-picked) -outline-offset-1 outline-transparent transition-[outline-color] time-tap ease-press focus:outline-ink';
/** About ten lines. Then the words scroll in the box. */
const MOST = 'max-h-210';
const HINT = transition('messageGoes', 'hint', 'opacity');

/** Somebody who writes Hindi with an input method presses Enter to take a word. Safari says so only with this old number. */
const TAKES_A_WORD = 229;
const isSend = ({ key, shiftKey, keyCode, nativeEvent }: KeyboardEvent): boolean =>
  key === 'Enter' && !shiftKey && !nativeEvent.isComposing && keyCode !== TAKES_A_WORD;

export type ComposerFieldProps = {
  text: string;
  hint: string;
  layout: Layout;
  beside: Beside;
  isUnderFiles: boolean;
  ref: Ref<HTMLTextAreaElement>;
  onWrite: (text: string) => void;
  onSend: () => void;
};

/** Where you write. It grows with the words. */
export const ComposerField = (props: ComposerFieldProps) => {
  const { text, hint, layout, beside, isUnderFiles, ref, onWrite, onSend } = props;
  const isReduced = useReducedMotion();
  const space = SPACE[layout];
  const copy = `min-w-0 flex-1 whitespace-pre-wrap leading-140 wrap-anywhere text-body ${space.copy}`;
  return (
    <div className="flex min-w-0 flex-1 self-stretch">
      <AnimatePresence initial={false}>
        {text === '' ? (
          <motion.span
            key="hint"
            aria-hidden
            data-move="hint"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={orInstant(ofMotion(HINT), isReduced)}
            className={`${copy} text-ink-quiet`}
          >
            {hint}
          </motion.span>
        ) : null}
      </AnimatePresence>
      {text === '' ? null : (
        // A line break at the end has no height by itself. The space behind it has.
        <span aria-hidden className={`invisible overflow-hidden ${MOST} ${copy}`}>
          {`${text} `}
        </span>
      )}
      <textarea
        ref={ref}
        rows={1}
        value={text}
        aria-label={hint}
        data-move={text === '' ? undefined : 'typed'}
        enterKeyHint="send"
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onWrite(event.target.value)}
        onKeyDown={(event) => {
          if (!isSend(event)) return;
          event.preventDefault();
          if (!event.repeat) onSend();
        }}
        className={`absolute resize-none bg-transparent leading-140 wrap-anywhere text-body text-ink ${LINE} ${isUnderFiles ? `${UNDER} ${space.under}` : `${ALONE} ${space.alone}`} ${space.field} ${space.end[beside]}`}
      />
    </div>
  );
};
