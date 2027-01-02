import type { Line } from '@app/protocol';

type FirstHelper = {
  readonly name: string;
  readonly trade: 'web' | 'code' | 'numbers' | 'writing' | 'people';
  readonly job: Line;
  readonly short: Line;
};

/** The five that everyone begins with. What they do stands in the word files, and is kept in the person's language. */
export const FIRST_HELPERS: readonly FirstHelper[] = [
  { name: 'Scout', trade: 'web', job: { say: 'auth.scout.job' }, short: { say: 'auth.scout.short' } },
  { name: 'Fixer', trade: 'code', job: { say: 'auth.fixer.job' }, short: { say: 'auth.fixer.short' } },
  { name: 'Ledger', trade: 'numbers', job: { say: 'auth.ledger.job' }, short: { say: 'auth.ledger.short' } },
  { name: 'Quill', trade: 'writing', job: { say: 'auth.quill.job' }, short: { say: 'auth.quill.short' } },
  { name: 'Desk', trade: 'people', job: { say: 'auth.desk.job' }, short: { say: 'auth.desk.short' } },
];
