// The seven states that every page needs, each with the name it has on the board `States` and what a page would say to draw it so.
import type { PageStateProps } from '../built.ts';

export const PAGE = 'F09 page of the sample';
/** Each press leaves its words in the page's title, so the check can see that it arrived. */
const press = (label: string) => ({
  label,
  onPress: () => {
    document.title = label;
  },
});

export const STATES = {
  loading: { board: 'Loading', props: { state: 'loading' }, buttons: [] },
  empty: {
    board: 'Nothing here yet',
    props: {
      state: 'empty',
      title: 'No tasks yet',
      text: 'Ask for something that takes a while, and it shows up here.',
      action: press('Ask Wiglaf'),
    },
    buttons: ['Ask Wiglaf'],
  },
  working: {
    board: 'Answering',
    props: {
      state: 'working',
      text: 'The Glasshouse fits everyone, and it’s the only one that lets',
      onStop: press('Stop answering').onPress,
    },
    buttons: ['Stop answering'],
  },
  offline: { board: 'Offline', props: { state: 'offline', at: Date.UTC(2027, 0, 5, 3, 34) }, buttons: [] },
  not_allowed: {
    board: 'Not allowed',
    props: { state: 'not_allowed', onAsk: press('Ask who sent it').onPress },
    buttons: ['Ask who sent it'],
  },
  limit_reached: {
    board: 'Limit reached',
    props: {
      state: 'limit_reached',
      limit: { amount: 20, currency: 'USD' },
      until: Date.UTC(2027, 0, 31, 18, 30),
      onChange: press('Change the limit').onPress,
    },
    buttons: ['Change the limit'],
  },
  failed: {
    board: 'Something failed',
    props: {
      state: 'failed',
      trade: 'code',
      title: 'The build stopped',
      text: 'A package is missing. Fixer can add it and start again.',
      actions: [press('Add it and retry'), press('Show the log')],
    },
    buttons: ['Add it and retry', 'Show the log'],
  },
} satisfies {
  [S in PageStateProps['state']]: { board: string; props: PageStateProps & { state: S }; buttons: string[] };
};
export type StateName = keyof typeof STATES;
