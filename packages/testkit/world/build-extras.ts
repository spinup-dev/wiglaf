// Refs the recorded parts point at that are not protocol collections themselves: people's phone entries,
// venues and the questions about them, code versions, the two "also yours" rows and the night's outcomes.
import type { Registry } from './registry.ts';

const VENDORS: [string, string][] = [
  ['northgate-print', 'Northgate Print'],
  ['rohans-kitchen', 'Rohan’s Kitchen'],
  ['glasshouse-events', 'Glasshouse Events'],
  ['bloom-co', 'Bloom & Co'],
  ['lighthouse-audio', 'LightHouse Audio'],
  ['pixel-pine', 'Pixel & Pine'],
];

const VENUES: [string, string][] = [
  ['glasshouse', 'Glasshouse'],
  ['riverside-hall', 'Riverside Hall'],
  ['mill-studio', 'Mill Studio'],
];

const QUESTIONS = ['power-for-the-band', 'rain-plan', 'side-gate-after-9'];

const OUTCOMES = ['menu-to-rohan', 'badges-ordered', 'sign-up-restored', 'venue-held'];

/** Registers every extra addressable thing and the two phone numbers a Call action may use. */
export const buildExtras = (reg: Registry): void => {
  reg.ref('people', 'contact', 'rohan-mehta', { name: 'Rohan Mehta', company: 'Rohan’s Kitchen', role: 'Caterer' });
  reg.phone(reg.ref('people', 'contact', 'rohan-mehta'), '+91-98220-11456');
  reg.ref('people', 'contact', 'anu-glasshouse', { name: 'Anu', company: 'Glasshouse Events' });
  reg.phone(reg.ref('people', 'contact', 'anu-glasshouse'), '+91-98220-77810');
  reg.ref('people', 'contact', 'kiran-northgate', { name: 'Kiran', company: 'Northgate Print' });

  for (const [id, name] of VENDORS) reg.ref('vendors', 'vendor', id, { name });
  for (const [id, name] of VENUES) reg.ref('places', 'venue', id, { name });
  for (const id of QUESTIONS) reg.ref('venues', 'question', id, { id });

  reg.ref('code', 'version', 'signup-before', { label: 'Live now', file: 'forms/signup.ts' });
  reg.ref('code', 'version', 'signup-after', { label: 'After', file: 'forms/signup.ts', added: 5, removed: 1 });
  reg.ref('code', 'pull-request', 'signup', { number: 8, repo: 'lantern/website', state: 'open' });

  reg.ref('tasks', 'review', 'seating-page', { title: 'Review Lina’s change', line: 'Seating page, 38 lines' });
  reg.ref('tasks', 'issue', 'slow-old-phones', { title: 'Slow page on old phones', line: '14 people since Monday' });

  for (const id of OUTCOMES) reg.ref('outcomes', 'done', id, { done: true });

  reg.ref('pages', 'site', 'guest-sign-up', { title: 'Guest sign-up page', version: 8 });
  reg.ref('places', 'visit', 'glasshouse-friday', { venue: 'Glasshouse', at: '2027-01-08T11:00:00+05:30' });
};
