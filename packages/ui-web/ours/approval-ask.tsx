import type { Trade } from '@app/brand';
import type { IconName } from '@app/tokens/web';
import { Fragment, type ReactNode } from 'react';
import { Icon } from '../controls/index.ts';
import type { Act } from './act.ts';
import { OtherButton, YesButton } from './act-button.tsx';
import { ApprovalFigure } from './approval-figure.tsx';

export type ApprovalRow = { label: string; values: readonly string[] };
type Ask = {
  /** What asks: Wiglaf itself, or a helper by its trade. */
  who: Trade | 'main';
  /** The act, as a question. */
  title: string;
  /** Why now, and until when. */
  why?: string;
  /** What the yes does, such as "Send to 3 people". Never "OK". */
  yes: Act;
  /** Between the yes and the no: Edit, or a look at what it's about. */
  edit?: Act;
};
export type ApprovalFull = Ask & {
  size?: 'full';
  /** The account, every recipient, every file. Each one stands there, and nothing is folded away. */
  rows?: readonly ApprovalRow[];
  subject?: string;
  /** The whole of what leaves. It shows as text, whatever it holds. */
  content?: string;
  /** What a word can't show, such as a picture that goes along. It stands under the content. */
  children?: ReactNode;
  /** Anything unusual, a line each. */
  notes?: readonly string[];
  no: Act;
};
/** The short one. Its yes opens the whole card. Only an act that fits in a line is decided here, and then it has a no. */
export type ApprovalShort = Ask & { size: 'row'; no?: Act };
export type ApprovalAsk = ApprovalFull | ApprovalShort;

export type AskProps = {
  ask: ApprovalAsk;
  titleId: string;
  isNew: boolean;
  /** What the yes says while the act is on its way. */
  sending: string | undefined;
  /** What to know while there's no line. It stands where the notes do, which come back with the yes. */
  offline: string | undefined;
};

const WORDS = 'min-w-0 leading-140 wrap-anywhere';

const Head = ({ ask, titleId, isNew }: Pick<AskProps, 'ask' | 'titleId' | 'isNew'>) => {
  const isShort = ask.size === 'row';
  return (
    <div className={`relative flex min-w-0 shrink-0 items-center gap-12 ${isShort ? 'shrink grow basis-240' : ''}`}>
      <ApprovalFigure who={ask.who} size={isShort ? 40 : 46} isNew={isNew} />
      <div className="relative flex min-w-0 flex-1 flex-col gap-1">
        <h2
          id={titleId}
          className={`rounded-mark leading-120 wrap-anywhere focus-visible:focus-ring ${isShort ? 'font-semibold tracking-(--text-h3--letter-spacing) text-lead' : 'text-h3'}`}
        >
          {ask.title}
        </h2>
        {ask.why ? <p className={`${WORDS} text-ink-soft text-small`}>{ask.why}</p> : null}
      </div>
    </div>
  );
};

/** An address may hold letters that turn a line around. Each value is a `bdi`, so they stay in their own. */
const Rows = ({ rows }: { rows: readonly ApprovalRow[] }) => (
  <dl className="relative grid shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-x-10 gap-y-6 text-small">
    {rows.map(({ label, values }) => (
      <Fragment key={label}>
        <dt className="min-w-44 max-w-120 leading-140 wrap-anywhere text-ink-quiet">{label}</dt>
        <dd className="flex min-w-0 flex-col gap-1">
          {values.map((value, index) => (
            <bdi key={`${value}-${index}`} className={`${WORDS} text-ink-soft`}>
              {value}
            </bdi>
          ))}
        </dd>
      </Fragment>
    ))}
  </dl>
);

const Details = ({ rows = [], subject, content, children }: ApprovalFull) => {
  const hasContent = Boolean(subject || content || children);
  if (!rows.length && !hasContent) return null;
  return (
    <div className="relative flex shrink-0 flex-col gap-6 rounded-button bg-raised p-12">
      {rows.length ? <Rows rows={rows} /> : null}
      {rows.length && hasContent ? <div aria-hidden className="my-2 h-1 shrink-0 bg-line" /> : null}
      {subject ? <p className={`${WORDS} font-semibold text-ui`}>{subject}</p> : null}
      {content ? (
        <p className="min-w-0 whitespace-pre-wrap font-normal leading-150 wrap-anywhere text-ink-soft text-ui">
          {content}
        </p>
      ) : null}
      {children}
    </div>
  );
};

const Note = ({ text, icon = 'eye' }: { text: string; icon?: IconName }) => (
  <div className="relative flex shrink-0 items-center gap-8 text-ink-quiet">
    <Icon name={icon} size={15} />
    <p className={`${WORDS} flex-1 text-small`}>{text}</p>
  </div>
);

const Acts = ({ ask, sending, offline }: Pick<AskProps, 'ask' | 'sending' | 'offline'>) => {
  const size = ask.size ?? 'full';
  const isSending = sending !== undefined;
  return (
    <>
      <YesButton act={ask.yes} size={size} sending={sending} isOff={offline !== undefined} />
      {ask.edit ? <OtherButton act={ask.edit} size={size} move="other0" isOff={isSending} /> : null}
      {ask.no ? <OtherButton act={ask.no} size={size} move="other1" isOff={isSending} /> : null}
    </>
  );
};

/** What is asked, all of it, and the two ways to answer. */
export const ApprovalQuestion = (props: AskProps) => {
  const { ask, offline } = props;
  if (ask.size === 'row')
    return (
      <div className="relative flex flex-wrap items-center gap-12 px-14 py-12">
        <Head {...props} />
        <div className="relative flex max-w-full shrink-0 flex-wrap gap-12">
          <Acts {...props} />
        </div>
      </div>
    );
  const notes = offline === undefined ? (ask.notes ?? []) : [offline];
  return (
    <div className="relative flex flex-col gap-12 p-16">
      <Head {...props} />
      <Details {...ask} />
      {notes.map((note) => (
        <Note key={note} text={note} />
      ))}
      <div className="relative flex shrink-0 flex-wrap gap-8">
        <Acts {...props} />
      </div>
    </div>
  );
};
