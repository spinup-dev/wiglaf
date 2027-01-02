import { brand } from '@app/brand';
import type { ComponentType, ReactNode } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { StepBar } from '../surfaces/index.ts';
import { ApprovalFrame } from './approval-frame.tsx';
import type { ApprovalState } from './approval-state.ts';
import { Composer, type ComposerProps } from './composer.tsx';
import { act, EMAIL, HEARD, LATE, SAID, WHY } from './drawn-data.ts';
import { LiveHead } from './live-head.tsx';
import { LivePart, type LivePartState } from './live-part.tsx';
import { Said, type SaidProps } from './said.tsx';

const box = (width: string, inside: ReactNode) => () => (
  <div className={`flex shrink-0 flex-col ${width}`}>{inside}</div>
);

const write = (props: Partial<ComposerProps>) =>
  box(
    'w-520',
    <Composer
      placeholder={`Ask ${brand.name}, or @ a helper`}
      add={act('Add something')}
      send={{ label: 'Send', onPress: () => undefined }}
      {...props}
    />,
  );
const mine = (state: SaidProps['state']) => () => (
  <Said by="you" {...(state ? { state } : {})}>
    {SAID.mine}
  </Said>
);
const answer = (words: string, state?: SaidProps['state']) =>
  box(
    'w-420',
    <Said by="other" {...(state ? { state } : {})}>
      {words}
    </Said>,
  );
const ask = (state: ApprovalState) => box('w-420', <ApprovalFrame {...EMAIL} state={state} />);
const part = (state: LivePartState, children?: ReactNode) =>
  box(
    'w-420',
    <LivePart title={LATE.title} state={state}>
      {children}
    </LivePart>,
  );

export const drawn: Drawn<ComponentType> = {
  parts: {
    Composer: {
      empty: write({ talk: act('Say it') }),
      typing: write({ text: 'Ask Northgate for 120 badges' }),
      listening: write({
        state: { kind: 'listening', label: 'Listening', heard: HEARD, time: '0:07', cancel: act('Throw it away') },
      }),
      answering: write({
        placeholder: `Tell ${brand.name} something`,
        state: { kind: 'answering', stop: act('Stop') },
      }),
      offline: write({ state: { kind: 'offline', label: 'Goes out when you’re back' } }),
      limit: write({ state: { kind: 'limit', label: 'Today’s $5 is used up', change: act('Change') } }),
    },
    Said: {
      'you.sending': mine({ kind: 'sending', label: 'Sending' }),
      'you.sent': mine({ kind: 'sent' }),
      'you.failed': mine({ kind: 'failed', label: 'Not sent. Try again', onRetry: () => undefined }),
      'helper.sent': answer(SAID.answer),
      'helper.streaming': answer(SAID.half, { kind: 'streaming' }),
      'helper.stopped': answer(SAID.half, { kind: 'stopped', label: 'You stopped it here' }),
    },
    ApprovalFrame: {
      'full.waiting': ask({ kind: 'waiting' }),
      'row.waiting': box(
        'w-560',
        <ApprovalFrame size="row" who="main" title={EMAIL.title} why={WHY} yes={act('Read it and decide')} />,
      ),
      sending: ask({ kind: 'sending', label: 'Sending' }),
      sent: ask({ kind: 'sent', label: 'Sent at 9:12 AM', detail: 'To Kiran, Dev and Lina' }),
      already: ask({ kind: 'already', label: 'Already sent at 9:12 AM', detail: 'It went out once, a moment ago' }),
      ranOut: ask({
        kind: 'ranOut',
        label: 'This ran out at noon',
        detail: 'The ₹140 price ended, so nothing was sent.',
        again: act('Ask Kiran again'),
        leave: act('Leave it'),
      }),
      changed: ask({
        kind: 'changed',
        label: 'It changed since you looked',
        detail: 'Your yes didn’t count, and nothing was sent.',
        read: act('Read it again'),
      }),
      notSure: ask({
        kind: 'notSure',
        label: 'Did this email go out?',
        detail: 'It stopped halfway. I won’t try again until you say.',
        did: act('It went out'),
        didNot: act('It didn’t'),
        look: act('Look in Sent'),
      }),
      offline: ask({ kind: 'offline', label: 'You’re offline. The button works again when you’re back.' }),
    },
    LiveHead: {
      rest: box(
        'w-900',
        <LiveHead
          title="3 vendors haven’t answered"
          sub="₹1.5L waits on them. Sound and lights can’t wait longer than Sunday."
          at="11:40 AM"
          why={act('Why this?')}
          keep={act('Keep it')}
        />,
      ),
    },
    LivePart: {
      loading: part({ kind: 'loading', label: 'Loading' }),
      rest: part(
        { kind: 'rest' },
        <>
          <StepBar done={3} of={4} hue="amber" label="3 of 4 days gone" />
          <p className="leading-140 text-ink-quiet text-small">Sound and lights is the risk</p>
        </>,
      ),
      failed: part({
        kind: 'failed',
        label: 'This part didn’t come. The rest is right.',
        again: act('Try again'),
      }),
      changed: part({ kind: 'changed' }, 'Bloom & Co answered: ₹17,000'),
    },
  },
};
