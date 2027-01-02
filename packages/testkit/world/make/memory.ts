import { brand } from '../../../brand/index.ts';
import type { LogLine, MemoryItem, Millis, UserId } from '../../../protocol/src/index.ts';
import { momentOf, TODAY } from '../clock.ts';
import { helperId, MEERA_CHAT, userId } from '../ids.ts';
import { refOf } from '../items.ts';
import type { Story } from '../story.ts';

/** The one that says so itself has no place it was found in. */
const isSaid = (from: string): boolean => from === 'You said so';
/** Where a thing was found. Its card has the story's own words: "From Kiran’s mail, December 22". */
export const sourceRef = (from: string) => refOf('memory/source', from);
export const memorySources = (story: Story): string[] => [
  ...new Set([...story.memory.items, ...story.memory.scout].map(({ from }) => from).filter((from) => !isSaid(from))),
];

/** What Wiglaf keeps for Meera, and what Scout keeps for his own work. */
export const makeMemory = (story: Story, at: Millis): MemoryItem[] => {
  const all = [
    ...story.memory.items.map((item) => ({ item, scope: 'workspace' as const })),
    ...story.memory.scout.map((item) => ({ item, scope: 'helper' as const, helperId: helperId('Scout') })),
  ];
  return all
    .map(({ item: { text, from, on, guess }, ...where }, i) => ({
      ...where,
      id: `memory_${i + 1}` as MemoryItem['id'],
      topic: text,
      content: text,
      isGuess: guess === true,
      source: isSaid(from) ? ('you_said_it' as const) : sourceRef(from),
      privacy: 'private_no_train' as const,
      createdAt: momentOf(on),
      updatedAt: momentOf(on),
    }))
    .filter((item) => item.createdAt <= at);
};

// ---------------------------------------------------------------- the log
const WHEN: Readonly<Record<string, string>> = {
  Yesterday: '2027-01-04',
  Friday: '2027-01-01',
  'December 30': '2026-12-30',
};
/** What kind of line it is, by what it says. The first that fits wins. */
const KINDS: readonly (readonly [says: RegExp, kind: LogLine['kind']])[] = [
  [/ refused /, 'refused'],
  [/ signed in /, 'signed_in'],
  [/^Fixer started /, 'allowed'],
  [/ changed |^You connected /, 'changed'],
  [/./, 'sent'],
];

const whoDid = (what: string, story: Story, me: UserId): LogLine['by'] => {
  const [who = ''] = what.split(' ');
  if (who === 'You') return { type: 'person', id: me };
  if (story.channel.people.includes(who)) return { type: 'person', id: userId(who) };
  return { type: 'agent', id: who === brand.name ? MEERA_CHAT : helperId(who) };
};

/** The log as Meera reads it, newest first. The story has its lines up to 9:10 and no later ones. */
export const makeActivity = (story: Story, at: Millis): LogLine[] => {
  const me = userId('Meera');
  return story.activity
    .map(([what, why, when], i) => ({
      seq: story.activity.length - i,
      at: momentOf(WHEN[when] ?? `${TODAY}T${when}`),
      what,
      why,
      kind: KINDS.find(([says]) => says.test(what))?.[1] ?? 'sent',
      by: whoDid(what, story, me),
      onBehalfOf: me,
    }))
    .filter((line) => line.at <= at);
};
