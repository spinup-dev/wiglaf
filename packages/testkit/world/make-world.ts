import { momentOf } from './clock.ts';
import { makeCards, makePhones } from './make/items.ts';
import { countMore, makeWhole } from './make/whole.ts';
import { loadStory } from './story.ts';
import type { LanternWorld, WorldOptions } from './types.ts';
import { lookAs, viewerOf } from './whose.ts';

const theOne = <T>([one]: readonly T[], what: string): T => {
  if (one === undefined) throw new Error(`Nobody said what the ${what} is for this person`);
  return one;
};

/** Lantern Events as it was at one minute, for one person. The same options give the same bytes each time. */
export const makeLanternWorld = ({ at, as = 'Meera' }: WorldOptions = {}): LanternWorld => {
  const story = loadStory();
  const time = at ?? momentOf(story.workspace.now);
  const viewer = viewerOf(story, as);
  const whole = makeWhole(story, time, viewer.name);
  const { cards, workspace, usage, billing, brief, ...lists } = lookAs(viewer, {
    ...whole,
    cards: makeCards(story, whole, time),
  });
  const items = Object.fromEntries(cards.map((card) => [card.ref, card]));
  const isOutside = viewer.place === 'invited' || viewer.place === 'newcomer';
  // A copy, so that nobody who changes a world changes the story that the next one is made from.
  return structuredClone({
    workspace: theOne(workspace, 'workspace'),
    ...lists,
    usage: theOne(usage, 'usage'),
    billing: theOne(billing, 'billing'),
    brief: brief[0] ?? null,
    moreRuns: isOutside ? 0 : countMore(whole, lists.runs),
    items,
    phones: makePhones(items),
  });
};
