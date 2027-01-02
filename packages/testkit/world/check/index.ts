import { namesIn } from './names.ts';
import { StoryFacts } from './story-facts.ts';
import { homelessWords } from './story-homes.ts';
import { amountsIn, daysIn, emailsIn, timesIn } from './values.ts';
import { visibleTexts } from './visible-text.ts';

export type MockupCheckInput = {
  /** The HTML of each mockup, by its path. */
  mockups: Readonly<Record<string, string>>;
  story: Readonly<Record<string, unknown>>;
  /** The text of each file of the contracts, by its path. */
  contracts: Readonly<Record<string, string>>;
};

/** Names of the app itself and not of Lantern: two of its pages, "Settings" and "Up next", and its second font, which
 *  comes from design/tokens.json. */
const OUR_OWN = new Set(['Settings', 'Up', 'Geist Mono']);

const madeUpIn = (text: string, facts: StoryFacts): string[] => [
  ...emailsIn(text).filter((email) => !facts.hasEmail(email)),
  ...amountsIn(text)
    .filter((amount) => !facts.hasAmount(amount))
    .map((amount) => amount.text),
  ...daysIn(text)
    .filter((day) => !facts.hasDay(day))
    .map((day) => day.text),
  ...timesIn(text)
    .filter((time) => !facts.hasTime(time))
    .map((time) => time.text),
  ...namesIn(text)
    .filter((name) => !OUR_OWN.has(name.text) && !facts.hasName(name))
    .map((name) => name.text),
];

/** One line for each thing on a mockup that the story doesn't say, and for each word of the story that no field can hold. */
export const mockupFaults = ({ mockups, story, contracts }: MockupCheckInput): string[] => {
  const facts = new StoryFacts(story);
  const madeUp = Object.entries(mockups).flatMap(([path, html]) =>
    [...new Set(visibleTexts(html).flatMap((text) => madeUpIn(text, facts)))].map(
      (value) => `${path}: "${value}" isn't in design/story.json`,
    ),
  );
  return [...madeUp, ...homelessWords(story, contracts)];
};
