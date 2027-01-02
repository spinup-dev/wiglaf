import { namesIn } from './names.ts';
import { homelessWords } from './story-homes.ts';
import { StoryFacts } from './story-facts.ts';
import { amountsIn, daysIn, emailsIn, timesIn } from './values.ts';
import { visibleTexts } from './visible-text.ts';

export type MockupCheckInput = {
  /** The HTML of each mockup, by its path. */
  mockups: Readonly<Record<string, string>>;
  story: Readonly<Record<string, unknown>>;
  /** The text of each file of the contracts, by its path. */
  contracts: Readonly<Record<string, string>>;
};

/** The page that shows the look of the app names its second font. It comes from design/tokens.json, and isn't about Lantern. */
const OF_THE_LOOK = new Set(['Geist Mono']);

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
    .filter((name) => !OF_THE_LOOK.has(name.text) && !facts.hasName(name))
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
