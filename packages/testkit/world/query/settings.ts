import { dateOf } from '../clock.ts';
import type { LanternWorld } from '../types.ts';
import type { Answers } from './answers.ts';
import { found, hasWords, pageOf } from './answers.ts';

/** The three places of the first visit, as the screen Welcome draws them. Its words belong to that screen's own package. */
const PLACES = [
  ['gmail', 'Gmail'],
  ['google_calendar', 'Google Calendar'],
  ['slack', 'Slack'],
] as const;
const placesOf = ({ connections }: LanternWorld) =>
  PLACES.map(([provider, name]) => ({
    provider,
    name,
    line: '',
    connected: connections.some((one) => one.provider === provider && one.status === 'active'),
  }));

export const settingAnswers: Answers = {
  'workspace.get': ({ workspace }) => ({
    name: workspace.name,
    type: workspace.plan === 'free' ? 'personal' : 'team',
    instructions: '',
  }),
  'connections.list': ({ connections }) => ({ connected: connections, more: [] }),
  'usage.month': ({ usage }, { month = usage.month }) =>
    found(month === usage.month ? usage : undefined, `month ${month}`),
  'activity.page': ({ activity }, { kind, personId, helperId, day, words, ...ask }) =>
    pageOf(
      activity.filter(
        (line) =>
          (kind === undefined || line.kind === kind) &&
          (personId === undefined || line.by.id === personId) &&
          (helperId === undefined || line.by.id === helperId) &&
          (day === undefined || dateOf(line.at) === day) &&
          hasWords(String(line.what), words),
      ),
      ask,
    ),
  'people.list': ({ people, invitations, billing }) => ({
    members: people,
    invitations,
    ...(billing.monthUsd > 0 ? { seatPriceUsd: billing.monthUsd / billing.seats } : {}),
    membersMayAddTools: false,
  }),
  'billing.get': ({ billing }) => billing,
  // Whoever has no workspace but their own has just come.
  'welcome.get': (world) => ({ done: world.workspace.plan !== 'free', places: placesOf(world) }),
};
