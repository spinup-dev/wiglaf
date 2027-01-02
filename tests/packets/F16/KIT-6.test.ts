// KIT-6: Nothing on a mockup is made up.
//
// Built in packages/testkit/world/index.ts:
//   mockupFaults({ mockups, story, contracts }): string[]
//
// Checks two things and returns one human-readable fault line for each problem found:
// 1. Mockup -> story grounding: extracts every proper name/email, money amount (₹ or $), calendar date, and clock time
//    from visible text of each mockup HTML (ignoring <style>, <script>, <svg>, data-part="system", and data-picture boxes).
//    Normalizes display formats against design/story.json (e.g., ₹1.85L <-> 185000, ₹4,20,000 <-> 420000, $1.84 <-> 1.84,
//    4:12 PM <-> 16:12, February 1 <-> 2027-02-01, chart axis ticks within the plotted range). Any amount, date, time,
//    email or proper entity name not grounded in `story` is reported with the screen path and value.
// 2. Story -> contracts coverage: verifies that every domain entity/section in `story` (outside meta/reference keys such
//    as rules, screens, whatIf, landing, theDay) has backing fields in `contracts`. Reports each word/field that no field
//    of the contracts can hold.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE, loadScreens, loadStory, worldDoor } from './built.ts';

const realMockups = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const screen of loadScreens()) {
    const rel = `design/screens/${screen.on}/dark/${screen.id}.html`;
    out[rel] = readFileSync(join(HERE, rel), 'utf8');
  }
  return out;
};

const realContracts = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const folder of ['contracts/protocol', 'contracts/sqlite', 'contracts/postgres']) {
    for (const file of readdirSync(join(HERE, folder))) {
      if (!/\.(ts|sql)$/.test(file)) continue;
      const rel = `${folder}/${file}`;
      out[rel] = readFileSync(join(HERE, rel), 'utf8');
    }
  }
  return out;
};

const samplePage = (body: string): Record<string, string> => ({
  'design/screens/web/dark/Sample.html': `<!doctype html><html><body><main>${body}</main></body></html>`,
});

describe('KIT-6', () => {
  it('finds nothing made up across all real mockups, design/story.json and contracts', async () => {
    const { mockupFaults } = await worldDoor();
    const mockups = realMockups();
    const contracts = realContracts();

    expect(Object.keys(mockups)).toHaveLength(112);
    expect(Object.keys(contracts).length).toBeGreaterThan(15);
    expect(mockupFaults({ mockups, story: loadStory(), contracts })).toEqual([]);
  });

  it('allows honest formatted values from design/story.json', async () => {
    const { mockupFaults } = await worldDoor();
    const html = [
      '<p>Meera Nair · kiran@northgate.example · Glasshouse Events · Rohan’s Kitchen</p>',
      '<p>₹1.85L · ₹4,20,000 · $1.84 of $5 · $9.40 of $20.00</p>',
      '<p>February 1 · December 13 · March 14 · 4:12 PM · 11:40 AM · 7:58 AM</p>',
    ].join('');

    expect(mockupFaults({ mockups: samplePage(html), story: loadStory(), contracts: realContracts() })).toEqual([]);
  });

  it('ignores non-content blocks such as style, script, svg, system chrome and data-picture', async () => {
    const { mockupFaults } = await worldDoor();
    const html = [
      '<style>.x { content: "Zara Kapoor ₹9,99,999 August 19 4:37 PM"; }</style>',
      '<script>const fake = "$84.50 zara@cobalt.example";</script>',
      '<svg><text>Cobalt Logistics ₹8,88,888</text></svg>',
      '<div data-part="system">4:37 PM · 99%</div>',
      '<div data-picture="true">Zara Kapoor · ₹7,77,777 · August 19</div>',
      '<p>Lantern Events · Meera Nair · ₹1,85,000</p>',
    ].join('');

    expect(mockupFaults({ mockups: samplePage(html), story: loadStory(), contracts: realContracts() })).toEqual([]);
  });

  it.each([
    ['an INR amount', '<p>Quote from Northgate Print: ₹7,77,777</p>', '7,77,777'],
    ['a lakh amount', '<p>Total planned: ₹9.99L</p>', '9.99L'],
    ['a USD amount', '<p>Spent today: $84.50</p>', '84.50'],
    ['a calendar date', '<p>Event moved to August 19</p>', 'August 19'],
    ['a full date with year', '<p>Contract signed on April 23, 2027</p>', 'April 23'],
    ['a 12-hour clock time', '<p>Last reply at 4:37 PM</p>', '4:37 PM'],
    ['a 24-hour clock time', '<p>Next check at 06:43</p>', '06:43'],
    ['a person name', '<p>Assigned to Zara Kapoor</p>', 'Zara Kapoor'],
    ['an email address', '<p>Sent to zara@cobalt.example</p>', 'zara@cobalt.example'],
    ['a company name', '<p>Invoice from Cobalt Logistics</p>', 'Cobalt Logistics'],
  ])('reports %s that is not in design/story.json', async (_, snippet, expectedToken) => {
    const { mockupFaults } = await worldDoor();
    const faults = mockupFaults({
      mockups: samplePage(snippet),
      story: loadStory(),
      contracts: realContracts(),
    });

    expect(faults.length).toBeGreaterThanOrEqual(1);
    expect(faults.some((f) => f.includes('Sample') && f.includes(expectedToken))).toBe(true);
  });

  it('reports story words that no field of the contracts can hold', async () => {
    const { mockupFaults } = await worldDoor();
    const extendedStory = {
      ...loadStory(),
      horoscope: {
        zodiacSign: 'Scorpio',
        astrologer: 'Pandit Sharma',
      },
    };
    const faults = mockupFaults({
      mockups: samplePage('<p>Scorpio · Pandit Sharma</p>'),
      story: extendedStory,
      contracts: realContracts(),
    });

    expect(faults.length).toBeGreaterThanOrEqual(1);
    expect(faults.some((f) => /horoscope|zodiacSign|astrologer/i.test(f))).toBe(true);
  });

  it('reports unbacked story data when contracts lack the fields to hold it', async () => {
    const { mockupFaults } = await worldDoor();
    const faults = mockupFaults({
      mockups: samplePage('<p>Meera Nair · ₹1,85,000</p>'),
      story: loadStory(),
      contracts: {},
    });

    expect(faults.length).toBeGreaterThan(0);
  });
});
