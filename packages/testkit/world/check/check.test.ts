import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { mockupFaults } from './index.ts';
import { visibleTexts } from './visible-text.ts';

const story = JSON.parse(readFileSync(join(import.meta.dirname, '../../../../design/story.json'), 'utf8'));
/** No contracts: each word of the story is then reported too, and those lines are left out here. */
const faultsOf = (html: string): string[] =>
  mockupFaults({ mockups: { page: `<body>${html}</body>` }, story, contracts: {} })
    .filter((line) => line.startsWith('page: '))
    .map((line) => line.split('"')[1] ?? '');

test.each([
  ['a name at the start', '<p>Zara Kapoor wrote back</p>', 'Zara Kapoor'],
  ['a name after a name we know', '<p>Ask Zara</p>', 'Ask Zara'],
  ['a known family name with another first one', '<p>Zara Nair wrote</p>', 'Zara Nair'],
  ['a name after a weekday', '<p>Due Friday Zara</p>', 'Due Friday Zara'],
  ['a name cut by a tag in the sentence', '<p>Sent to <b>Zara</b></p>', 'Zara'],
  ['a name in letters of HTML', '<p>Sent by Bloom &amp; Zara</p>', 'Bloom & Zara'],
  ['an amount in a column without its sign', '<td>7,77,777</td>', '7,77,777'],
  ['a small amount with its sign', '<p>$1.85 today</p>', '$1.85'],
  ['an amount in a money the story never has', '<p>€185 a night</p>', '€185'],
  ['a lakh that rounds to something else', '<p>₹1.86L</p>', '₹1.86L'],
  ['a lakh in Hindi', '<p>₹1.86 लाख</p>', '₹1.86 लाख'],
  ['a day written the other way around', '<p>on 19 August</p>', '19 August'],
  ['a day in Hindi', '<p>19 अगस्त की जगह</p>', '19 अगस्त'],
  ['the right day of a wrong year', '<p>January 5, 2031</p>', 'January 5, 2031'],
  ['a time in the other half of the day', '<p>at 9:31 PM</p>', '9:31 PM'],
  ['an hour without minutes', '<p>at 3 AM</p>', '3 AM'],
])('finds %s', (_, html, value) => {
  expect(faultsOf(html)).toEqual([value]);
});

test.each([
  '<p>Ask Priya, or call LightHouse Audio on Friday</p>',
  '<p>₹1,85,000 is ₹1.85L, and 4,20,000 is more</p>',
  '<p>14 मार्च, and March 14, 2027</p>',
  '<p>Seen at 9:31 and at 09:31, until noon or 12 PM</p>',
  '<p>It’s #FF6B4A, and I may say so</p>',
])('lets %s stand', (html) => {
  expect(faultsOf(html)).toEqual([]);
});

test('reads boxes one by one, and goes on after a picture that has boxes of its own', () => {
  const html = '<a>One</a><a>Two</a><div data-picture><div>no<br>no</div><img src="x">no</div><p>A <b>bold</b> end</p>';
  expect(visibleTexts(html)).toEqual(['One', 'Two', 'A bold end']);
});
