// Small phones, big letters, longer words, Hindi, and reading from the right.
import { expect, type Page, test } from '@playwright/test';
import { close, named, open, placeOf, show } from './open.ts';

test.afterAll(close);

const WHEN = [
  { id: 'daily', label: 'Every day at 7:30 AM' },
  { id: 'off', label: 'Off' },
];
const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
  { id: 'calendar', label: 'Calendar' },
];
/** The most common width of an Android phone is 360, and 320 is the least (VIS-5, VIS-4). A page leaves 16 at each side. */
for (const width of [320, 360])
  for (const [name, part] of [
    ['Field', 'field'],
    ['Picker', 'picker'],
  ] as const)
    test(`${name} fits on a phone that is ${width} wide`, async ({ page }) => {
      await open(page, { width, room: 'column' });
      await show(page, name, { label: 'When', items: WHEN, value: 'daily' });
      expect((await placeOf(named(page, part))).right).toBeLessThanOrEqual(width - 16);
    });

/** How much of some words lies outside the box that cuts them off. */
const cutOff = (page: Page, words: string): Promise<number> =>
  page.getByText(words).evaluate((el) => {
    let most = 0;
    const own = el.getBoundingClientRect();
    for (let at = el.parentElement; at; at = at.parentElement) {
      if (getComputedStyle(at).overflow === 'visible') continue;
      const box = at.getBoundingClientRect();
      most = Math.max(most, own.bottom - box.bottom, own.right - box.right, box.left - own.left);
    }
    return Math.max(most, el.scrollWidth - el.clientWidth);
  });
const WRONG: [string, string, number][] = [
  [
    'a reason of two lines',
    'This key does not open anything yet. Copy the whole key again, from the page where you made it',
    1,
  ],
  ['a reason in Hindi', 'यह कुंजी अभी कुछ नहीं खोलती। जिस पेज पर आपने इसे बनाया था, वहाँ से पूरी कुंजी फिर से कॉपी कीजिए', 1],
  ['a short reason at 200% text', 'The part after the @ isn’t complete', 2],
];
for (const [what, error, letters] of WRONG)
  test(`a Field shows all of ${what}`, async ({ page }) => {
    await open(page, { letters, still: true });
    await show(page, 'Field', { label: 'Key', value: 'sk-1', error });
    expect(await cutOff(page, error)).toBeLessThanOrEqual(1);
  });

for (const value of [true, false])
  test(`the knob of a Switch that is ${value ? 'on' : 'off'} stays in it when one reads from the right`, async ({
    page,
  }) => {
    await open(page, { dir: 'rtl', still: true });
    await show(page, 'Switch', { label: 'Notify', value });
    const [track, knob] = [
      await placeOf(named(page, 'switch')),
      await placeOf(page.locator('[data-part="switch"] > *')),
    ];
    expect(knob.left).toBeGreaterThanOrEqual(track.left);
    expect(knob.right).toBeLessThanOrEqual(track.right);
    // On is at the end: at the left here.
    const isAtLeft = knob.left - track.left < track.right - knob.right;
    expect(isAtLeft).toBe(value);
  });

test('the mark of Segments lies under the open view when one reads from the right', async ({ page }) => {
  await open(page, { dir: 'rtl', still: true });
  await show(page, 'Segments', { items: VIEWS, value: 'board', isTracked: true });
  const [mark, view] = [await placeOf(named(page, 'mark')), await placeOf(named(page, 'seg1'))];
  expect(Math.abs(mark.left - view.left)).toBeLessThanOrEqual(1);
});

/** I18-6: a made-up language, 40% longer and with tall letters. */
const longer = (words: string): string => `${words} ${'ज़ूँ'.repeat(Math.ceil((words.length * 0.4) / 2))}`;
test('held: words that are 40% longer stay whole, and break no button into two lines', async ({ page }) => {
  await open(page, { width: 360, still: true });
  const whole = async (name: string, words: string[], props: Record<string, unknown>) => {
    await show(page, name, props);
    for (const word of words) {
      expect.soft(await cutOff(page, word), `${name}: ${word}`).toBeLessThanOrEqual(1);
      expect.soft((await placeOf(page.getByText(word))).height, `${name}: ${word}`).toBeLessThan(30);
    }
  };
  const [send, more, copy] = [longer('Send to 3 people'), longer('Make it shorter'), longer('Make a copy')];
  await whole('Button', [send], { label: send, kind: 'yes' });
  await whole('Chip', [more], { label: more, onPress: 'call' });
  await whole('Menu', [copy], { label: 'More', items: [{ label: copy, icon: 'copy' }] });
  const views = VIEWS.map(({ id, label }) => ({ id, label: longer(label) }));
  const names = views.map((view) => view.label);
  await whole('Segments', names, { items: views, value: 'list' });
  expect((await placeOf(named(page, 'segments'))).right).toBeLessThanOrEqual(344);
});
