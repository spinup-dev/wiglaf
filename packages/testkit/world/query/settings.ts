import type { Answers } from './answers.ts';
import { pageOf, hasWords } from './answers.ts';

const SEAT_USD = 20;
export const settingAnswers: Answers = {
  'workspace.get': ({ workspace }) => ({ name: workspace.name, type: 'team', instructions: '' }),
  'connections.list': ({ connections }) => ({ connected: connections, more: [] }),
  'usage.month': ({ usage }) => usage,
  'activity.page': ({ activity }, { kind, personId, helperId, words, ...ask }) =>
    pageOf(
      activity.filter(
        (line) =>
          (kind === undefined || line.kind === kind) &&
          (personId === undefined || line.by.id === personId) &&
          (helperId === undefined || line.by.id === helperId) &&
          hasWords(String(line.what), words),
      ),
      ask,
    ),
  'people.list': ({ people, invitations }) => ({
    members: people,
    invitations,
    seatPriceUsd: SEAT_USD,
    membersMayAddTools: false,
  }),
  'billing.get': ({ billing }) => billing,
};
