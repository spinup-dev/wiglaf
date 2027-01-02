// Only types come in here, because gen.ts uses it before there is a generated.ts.
import type { StoryFile } from '../story.ts';

type Version = { n: number; at: string };
/** The venue comparison has times and no numbers, the sign-up page has both. Both lists are read into the order of time. */
export const versionsOf = (file: StoryFile): Version[] => {
  const rows = file.versions ?? [];
  if (rows.every(([first]) => typeof first === 'number')) {
    return rows.map(([n, at]) => ({ n: Number(n), at: String(at) }));
  }
  return rows.toReversed().map(([at], i) => ({ n: i + 1, at: at === 'now' ? '09:10' : String(at) }));
};
/** The version of a file that has no list of them. */
export const onlyVersion = (file: StoryFile): number => file.version ?? 1;
