import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { type Shot, shotFaults } from '../../visual/lib/compare.ts';
import { ROOT, screens, THEMES, type Theme } from '../../visual/lib/drawings.ts';
import { addMeasure, keep, shootPage } from '../../visual/lib/pages.ts';
import { type Area, type Drawing, phone } from './phone.ts';

const viewport = { width: 390, height: 844 };
test.use({ viewport });

async function drawing(page: Page, id: string, theme: Theme): Promise<Drawing> {
  await addMeasure(page);
  await page.goto(pathToFileURL(`${ROOT}/design/screens/phone/${theme}/${id}.html`).href);
  const shot = await shootPage(page);
  const system = await page.locator('[data-part="system"]').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  return { ...shot, system };
}

function paint(shot: Shot, areas: Area[], color: number) {
  const png = PNG.sync.read(shot.png);
  for (const { x, y, width, height } of areas)
    for (let row = y; row < y + height; row++)
      for (let col = x; col < x + width; col++) png.data.writeUInt32BE(color, 4 * (row * png.width + col));
  shot.png = PNG.sync.write(png);
}

// Check the host independently too. A comparator that accepts every native
// capture must not be able to pass just by rejecting the synthetic faults.
for (const id of ['PhoneTasks', 'PhoneOffline', 'PhoneMail'])
  test(`VIS-10, Android draws ${id} in both themes`, async ({ page }) => {
    const host = await phone();
    const screen = screens.find((s) => s.id === id);
    if (!screen) throw new Error(`No drawing for ${id}`);
    for (const theme of THEMES) {
      const want = await drawing(page, id, theme);
      const got = await host.capture(screen, theme);
      expect(PNG.sync.read(got.png)).toMatchObject(viewport);
      const { faults, diff } = host.compare(want, got);
      if (faults.length) keep(`VIS-10-${id}-${theme}`, { drawn: want.png, ours: got.png, differ: diff });
      expect(faults).toEqual([]);
      for (const shot of [want, got]) paint(shot, want.system, 0x000000ff);
      expect(shotFaults(want, got, { px: 8, pixels: 0.05 }).faults).toEqual([]);
    }
  });

function copy({ png, boxes, words, things }: Shot): Shot {
  return { png: Buffer.from(png), ...structuredClone({ boxes, words, things }) };
}

function required<T>(item: T | undefined | null): T {
  if (!item) throw new Error('PhoneTasks no longer has the sample element');
  return item;
}

function targets(shot: Shot) {
  const buttons = shot.boxes.filter((b) => b.name === 'button');
  const button = required(buttons[0]);
  return {
    button,
    other: required(buttons[1]),
    type: required(button.type),
    title: required(shot.things.find((t) => t.name === 'Tasks')),
    icon: required(shot.things.find((t) => t.name === 'the icon plus')),
  };
}

const band = (height: number): Area[] => [{ x: 0, y: 100, width: viewport.width, height }];
const plants: [string, RegExp, (shot: Shot, parts: ReturnType<typeof targets>) => void][] = [
  [
    'left',
    /left/,
    (_, { button }) => {
      button.left -= 9;
    },
  ],
  [
    'top',
    /top/,
    (_, { button }) => {
      button.top += 9;
    },
  ],
  [
    'width',
    /width/,
    (_, { button }) => {
      button.width += 9;
    },
  ],
  [
    'height',
    /height/,
    (_, { button }) => {
      button.height -= 9;
    },
  ],
  [
    'ground',
    /ground/,
    (_, { button }) => {
      button.ground = [255, 0, 255, 255];
    },
  ],
  [
    'corner',
    /corner/,
    (_, { button }) => {
      button.corners[0] = 1;
    },
  ],
  [
    'line',
    /line/,
    (_, { button }) => {
      button.lines[0] = [5, 0, 0, 0];
    },
  ],
  [
    'font',
    /letters|font/,
    (_, { type }) => {
      type.family = 'serif';
    },
  ],
  [
    'reading order',
    /button/,
    (_, { button, other }) => {
      [button.left, other.left] = [other.left, button.left];
    },
  ],
  [
    'missing box',
    /button/,
    (shot, { button }) => {
      shot.boxes.splice(shot.boxes.indexOf(button), 1);
    },
  ],
  [
    'extra box',
    /button/,
    (shot, { button }) => {
      shot.boxes.push(button);
    },
  ],
  [
    'missing word',
    /missing/,
    (shot) => {
      shot.words.shift();
    },
  ],
  [
    'extra word',
    /extra|drawn/,
    (shot) => {
      shot.words.push('unexpected');
    },
  ],
  [
    'title location',
    /Tasks/,
    (_, { title }) => {
      title.top += 9;
    },
  ],
  [
    'title size',
    /Tasks/,
    (_, { title }) => {
      title.size = 40;
    },
  ],
  [
    'title weight',
    /Tasks/,
    (_, { title }) => {
      title.weight = 100;
    },
  ],
  [
    'title ink',
    /Tasks/,
    (_, { title }) => {
      title.ink = [255, 0, 255, 255];
    },
  ],
  [
    'icon location',
    /plus/,
    (_, { icon }) => {
      icon.left -= 9;
    },
  ],
  [
    'icon ink',
    /plus/,
    (_, { icon }) => {
      icon.ink = [255, 0, 255, 255];
    },
  ],
  ['over five percent', /pixels/, (shot) => paint(shot, band(46), 0xff00ffff)],
];

test('VIS-10, twenty independent changes each fail for the right reason', async ({ page }) => {
  const host = await phone();
  expect(new Set(plants.map(([name]) => name)).size).toBe(20);
  for (const theme of THEMES) {
    const want = await drawing(page, 'PhoneTasks', theme);
    expect(host.compare(want, copy(want)).faults).toEqual([]);
    for (const [name, reason, change] of plants) {
      const got = copy(want);
      change(got, targets(got));
      const { faults, diff } = host.compare(want, got);
      expect.soft(faults, name).toContainEqual(expect.stringMatching(reason));
      if (name === 'over five percent') expect(PNG.sync.read(required(diff))).toMatchObject(viewport);
    }
  }
});

test('VIS-10, the system, eight points and less than five percent pass', async ({ page }) => {
  const host = await phone();
  const want = await drawing(page, 'PhoneTasks', 'dark');
  const got = copy(want);
  const { button, title, icon } = targets(got);
  button.left += 8;
  title.top -= 8;
  icon.left += 8;
  paint(got, [...want.system, ...band(37)], 0xff00ffff);
  expect(host.compare(want, got).faults).toEqual([]);
});
