import type { Act } from './act.ts';
import type { ApprovalFull } from './approval-ask.tsx';

/** A button of a drawing leads nowhere. */
export const act = (label: string): Act => ({ label, onPress: () => undefined });

export const WHY = 'Until noon, when the ₹140 price ends';
export const EMAIL: ApprovalFull = {
  who: 'main',
  title: 'Send this email to 3 people?',
  why: WHY,
  rows: [
    { label: 'From', values: ['meera@lantern.example'] },
    { label: 'To', values: ['kiran@northgate.example'] },
    { label: 'Cc', values: ['dev@lantern.example', 'lina@lantern.example'] },
  ],
  subject: 'Badges for March 14',
  content:
    'Hi Kiran, can you print 120 badges for March 14, on the same stock as last time? If you can hold the ₹140 price, I’ll confirm today. Meera',
  notes: ['Lina wasn’t on the earlier emails.'],
  yes: act('Send to 3 people'),
  edit: act('Edit'),
  no: act('Don’t send'),
};

export const SAID = {
  mine: 'Ask Northgate for 120 badges at the same price',
  answer: 'The ₹140 price holds until noon. I’ve written to Kiran and wait for your yes.',
  half: 'The ₹140 price holds until',
};
export const LATE = { title: 'If they don’t answer by Friday' };
/** Seven seconds of somebody talking, as loud as each moment was. */
export const HEARD = [6, 12, 20, 26, 18, 10, 22, 28, 16, 8, 14, 24, 20, 10, 6, 16, 22, 12].map((high) => high / 28);
