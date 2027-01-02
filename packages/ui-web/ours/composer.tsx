import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { FOCUS, PRESS } from '../controls/focus.ts';
import { Button, Chip, Icon } from '../controls/index.ts';
import type { Act } from './act.ts';
import { type Beside, ComposerField, type Layout } from './composer-field.tsx';
import { Send, Sign, Stop } from './composer-signs.tsx';

export type ComposerState =
  | { kind: 'ready' }
  /** Wiglaf answers. What is written now goes to it too. */
  | { kind: 'answering'; stop: Act }
  /** No line. What is sent goes out later, and `label` says so. */
  | { kind: 'offline'; label: string }
  /** Nothing more goes out today. What was written comes back with the next state. */
  | { kind: 'limit'; label: string; change: Act }
  /** It hears you. `heard` is how loud it was, from 0 to 1, the newest last. */
  | { kind: 'listening'; label: string; heard: readonly number[]; time: string; cancel: Act };

export type ComposerProps = {
  /** What the empty box says. */
  placeholder: string;
  state?: ComposerState;
  /** Gets the words, without the space around them. Never called for an empty box. */
  send: { label: string; onPress: (text: string) => void };
  /** The plus. */
  add: Act;
  /** The microphone. Without it there is none. */
  talk?: Act;
  /** "Asks before sending": it opens the list of what is asked about, and switches nothing. With it the box is a tall one. */
  asksFirst?: Act;
  /** Short words beside that, such as that this chat isn't kept. Only in a tall box. */
  chips?: readonly { label: string }[];
  /** This chat isn't kept, and the line around the box says so too. */
  isTemporary?: boolean;
  /** For a caller that keeps the words itself, such as a draft. Without it the box does. */
  text?: string;
  onWrite?: (text: string) => void;
  /** Files that go along. They stand over the words. */
  children?: ReactNode;
};

const ICON = { line: 18, tall: 19 } as const;
const BARS = 18;
/** In px: how high a bar is for the loudest, and never lower than twice its width. */
const [LOUD, QUIET] = [28, 6];
/** At the end of the last line, and in the middle while there is only one. */
const LOW = { line: 'mb-6', tall: '' };

/** Everything about the box that its pieces draw from. */
type Shown = ReturnType<typeof useComposer>;
type WrittenState = Exclude<ComposerState, { kind: 'listening' | 'limit' }>;

const Listening = ({ state }: { state: Extract<ComposerState, { kind: 'listening' }> }) => {
  const last = state.heard.slice(-BARS);
  return (
    <>
      <div
        role="img"
        aria-label={state.label}
        className="relative flex h-28 min-w-0 flex-1 items-center gap-3 overflow-hidden"
      >
        {last.map((loud, index) => (
          <span
            key={index}
            className="w-3 shrink-0 rounded-full bg-coral"
            style={{ height: Math.max(QUIET, Math.min(1, loud) * LOUD) }}
          />
        ))}
      </div>
      <span className="shrink-0 font-mono leading-140 text-ink-quiet text-small">{state.time}</span>
    </>
  );
};

/** What stands where the words would, while nobody can write. */
const Instead = ({ state }: { state: Extract<ComposerState, { kind: 'listening' | 'limit' }> }) =>
  state.kind === 'listening' ? (
    <Listening state={state} />
  ) : (
    <p className="min-w-0 flex-1 leading-140 wrap-anywhere text-body text-ink-quiet">{state.label}</p>
  );

/** What stands before the words, or begins the line below them. */
const Lead = ({ state, add, layout }: Shown) => {
  const size = ICON[layout];
  if (state.kind === 'listening') return <Sign act={state.cancel} icon="x" layout={layout} />;
  if (state.kind === 'limit')
    return (
      <span className="flex shrink-0 text-amber-text">
        <Icon name="gauge" size={size} />
      </span>
    );
  if (state.kind === 'offline')
    return (
      <span className={`relative flex shrink-0 text-ink-quiet ${layout === 'line' ? 'mb-14' : ''}`}>
        <Icon name="wifi-off" size={size} label={state.label} />
      </span>
    );
  return <Sign act={add} icon="plus" layout={layout} className={LOW[layout]} />;
};

/** What stands after them. While Wiglaf answers, a full box has both: the sign that stops it, and the arrow. */
const Tail = ({ state, talk, send, layout, beside, isFull, sendIt }: Shown) => {
  if (state.kind === 'limit') return <Button label={state.change.label} onPress={state.change.onPress} />;
  const low = state.kind === 'listening' ? '' : LOW[layout];
  const stop = state.kind === 'answering' ? state.stop : undefined;
  return (
    <>
      {talk && beside === 'talk' && state.kind !== 'listening' ? (
        <Sign act={talk} icon="mic" layout={layout} className={low} />
      ) : null}
      {stop && isFull ? <Stop act={stop} layout={layout} className={low} /> : null}
      <Send
        send={{ label: send.label, onPress: sendIt }}
        stop={isFull ? undefined : stop}
        layout={layout}
        className={low}
      />
    </>
  );
};

/** The line of the box goes on around the files while somebody writes below them. */
const Files = ({ layout, children }: { layout: Layout; children: ReactNode }) => (
  <div
    className={`relative z-1 -mx-1 -mt-1 flex bg-clip-padding flex-wrap gap-8 border-picked border-transparent border-b-0 bg-composer p-13.5 pb-0 transition-[border-color] time-tap ease-press group-has-[textarea:focus]:border-ink ${layout === 'line' ? 'rounded-t-tile' : 'rounded-t-panel'}`}
  >
    {children}
  </div>
);

/** As high as the other chips of a tall box, and pressed like them. */
const AsksFirst = ({ act }: { act: Act }) => (
  <button
    type="button"
    data-part="chip"
    onClick={act.onPress}
    className={`relative flex min-h-28 min-w-0 items-center rounded-chip bg-fill-strong px-10 text-start font-medium text-ink-soft text-small hover:bg-fill-hover ${PRESS} ${FOCUS}`}
  >
    {act.label}
  </button>
);

const CORNERS = { line: 'rounded-tile', tall: 'rounded-panel' };

const besideOf = (isAnswering: boolean, isFull: boolean, canTalk: boolean): Beside => {
  if (isAnswering) return isFull ? 'stop' : 'nothing';
  return canTalk && !isFull ? 'talk' : 'nothing';
};
/** The words, kept here unless the caller keeps them. */
const useWords = ({ text, onWrite }: Pick<ComposerProps, 'text' | 'onWrite'>) => {
  const [own, setOwn] = useState('');
  const write = (next: string): void => {
    setOwn(next);
    onWrite?.(next);
  };
  return [text ?? own, write] as const;
};

const isForWriting = (state: ComposerState): state is WrittenState =>
  state.kind !== 'listening' && state.kind !== 'limit';
/** What was pressed while it listened is gone, and the words it heard stand in the field. So the cursor comes there. */
const useCursorComesBack = (field: RefObject<HTMLTextAreaElement | null>, kind: ComposerState['kind']): void => {
  const last = useRef(kind);
  useLayoutEffect(() => {
    if (last.current === 'listening') field.current?.focus();
    last.current = kind;
  }, [field, kind]);
};

const useComposer = (props: ComposerProps) => {
  const { state = { kind: 'ready' }, send, talk, asksFirst } = props;
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, write] = useWords(props);
  useCursorComesBack(field, state.kind);
  const isFull = text.trim() !== '';
  const sendIt = (): void => {
    field.current?.focus();
    if (!isFull) return;
    write('');
    send.onPress(text.trim());
  };
  const layout: Layout = asksFirst ? 'tall' : 'line';
  const beside = besideOf(state.kind === 'answering', isFull, talk !== undefined);
  return { ...props, state, field, text, write, layout, beside, isFull, sendIt };
};

const Middle = ({ state, text, field, write, ...shown }: Shown) =>
  isForWriting(state) ? (
    <ComposerField
      ref={field}
      text={text}
      hint={state.kind === 'offline' ? state.label : shown.placeholder}
      layout={shown.layout}
      beside={shown.beside}
      isUnderFiles={Boolean(shown.children)}
      onWrite={write}
      onSend={shown.sendIt}
    />
  ) : (
    <Instead state={state} />
  );

const Tall = ({ asksFirst, chips = [], ...shown }: Shown & { asksFirst: Act }) => (
  <div className="relative flex flex-col gap-12 ps-16 pe-12 pt-14 pb-12">
    <div className="flex min-w-0 items-center gap-10">
      <Middle {...shown} />
    </div>
    <div className="relative flex min-w-0 items-center gap-8">
      <Lead {...shown} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-8">
        <AsksFirst act={asksFirst} />
        {chips.map(({ label }) => (
          <Chip key={label} label={label} />
        ))}
      </div>
      <Tail {...shown} />
    </div>
  </div>
);
const Line = (shown: Shown) => (
  <div
    className={`relative flex min-h-46 gap-10 ps-12 pe-7 ${isForWriting(shown.state) ? 'items-end' : 'items-center'}`}
  >
    <Lead {...shown} />
    <Middle {...shown} />
    <Tail {...shown} />
  </div>
);

const edgeOf = ({ state, isFull, isTemporary }: Shown): string =>
  [
    isTemporary ? 'border-dashed' : '',
    isFull && isForWriting(state) ? 'border-ink-quiet' : 'border-line',
    state.kind === 'listening' ? '' : 'shadow-rest',
  ].join(' ');

/** The box you write in. It is the same everywhere. */
export const Composer = (props: ComposerProps) => {
  const { asksFirst, children, ...shown } = useComposer(props);
  return (
    <div
      data-part="composer"
      className={`group relative isolate flex w-full min-w-0 shrink-0 flex-col border bg-composer text-ink transition-colors time-tap ease-press ${CORNERS[shown.layout]} ${edgeOf(shown)}`}
    >
      {children ? <Files layout={shown.layout}>{children}</Files> : null}
      {asksFirst ? (
        <Tall {...shown} asksFirst={asksFirst}>
          {children}
        </Tall>
      ) : (
        <Line {...shown}>{children}</Line>
      )}
    </div>
  );
};
