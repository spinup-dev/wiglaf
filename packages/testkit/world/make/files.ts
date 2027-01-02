import { createHash } from 'node:crypto';
import {
  ARTIFACT_KINDS,
  type Artifact,
  type ArtifactKind,
  canonicalize,
  type Millis,
  type Ref,
} from '../../../protocol/src/index.ts';
import { momentOf } from '../clock.ts';
import { refOf } from '../items.ts';
import { loadStory, type Story, type StoryFile } from '../story.ts';

const KIND: Readonly<Record<string, ArtifactKind>> = { film: 'motion', pictures: 'file' };
const kindOf = (word: string): ArtifactKind => {
  const kind = KIND[word] ?? ARTIFACT_KINDS.find((known) => known === word);
  if (!kind) throw new Error(`The story has a file that isn't of a kind of ours: "${word}"`);
  return kind;
};

/** The block that opens each kind, and what it calls one of them. */
const PLACE: Partial<Readonly<Record<ArtifactKind, `${string}/${string}`>>> = {
  doc: 'docs/doc',
  sheet: 'sheets/sheet',
  slide: 'slides/deck',
  site: 'apps/site',
  dashboard: 'dashboards/dashboard',
  whiteboard: 'whiteboards/board',
  design: 'designs/design',
  motion: 'motion/film',
};
const FILE_ID = 'file_';
const placeOf = (kind: ArtifactKind, key: string): Ref => refOf(PLACE[kind] ?? 'library/file', key);
export const refOfFile = ({ id, kind }: Artifact): Ref => placeOf(kind, id.slice(FILE_ID.length));
/** By the name a file has in the story, such as 'venue-comparison'. */
export const fileRef = (key: string): Ref => {
  const file = loadStory().files[key];
  if (!file) throw new Error(`The story has no file "${key}"`);
  return placeOf(kindOf(file.kind), key);
};

type Version = { n: number; at: string };
/** The venue comparison has times and no numbers, the sign-up page has both. Both lists are read into the order of time. */
const versionsOf = (file: StoryFile): Version[] => {
  const rows = file.versions ?? [];
  if (rows.every(([first]) => typeof first === 'number')) {
    return rows.map(([n, at]) => ({ n: Number(n), at: String(at) }));
  }
  return rows.toReversed().map(([at], i) => ({ n: i + 1, at: at === 'now' ? '09:10' : String(at) }));
};

const WORDS: Readonly<Record<string, string>> = { now: '09:10', yesterday: '2027-01-04' };
/** The first time the story tells for a file. Scout's nine pictures are from the day before, as his own page says. */
const changedAt = (file: StoryFile): string => {
  const time = file.savedAt ?? file.finished ?? file.sent ?? file.at ?? file.readAt ?? file.changed ?? 'yesterday';
  return WORDS[time] ?? time;
};
/** When a file came to be, where that isn't when it last changed. Lina's first try was there on Monday. */
const BORN: Readonly<Record<string, string>> = {
  'weekly-sales': '08:00',
  'march-launch-budget': '2027-01-04',
  'sales-sheet': '2027-01-04',
  'seating-ideas': '2027-01-04',
  'launch-invitation': '10:50',
  'launch-film': '11:02',
};

/** Who made it, where the file's own entry doesn't say. Meera brought the sales sheet along herself. */
const MADE_BY: Readonly<Record<string, string>> = {
  'guest-sign-up': 'Fixer',
  'weekly-sales': 'Ledger',
  'sales-sheet': 'Meera',
};
const PEOPLE = new Set(['Lina', 'Meera']);

/** Which version is there at one minute, and since when. Nothing, when the file isn't there yet. */
const stateAt = (key: string, file: StoryFile, at: Millis): { version: number; updatedAt: Millis } | undefined => {
  if (file.versions) {
    const last = versionsOf(file).findLast((version) => momentOf(version.at) <= at);
    return last && { version: last.n, updatedAt: momentOf(last.at) };
  }
  const changed = momentOf(changedAt(file));
  const born = momentOf(BORN[key] ?? changedAt(file));
  return born > at ? undefined : { version: file.version ?? 1, updatedAt: changed <= at ? changed : born };
};

const makeFile = (key: string, file: StoryFile, at: Millis): Artifact | undefined => {
  const state = stateAt(key, file, at);
  if (!state) return undefined;
  const madeBy = file.by ?? MADE_BY[key] ?? 'Quill';
  const producer = `turn_${key.replaceAll('-', '_')}` as NonNullable<Artifact['producer']>;
  return {
    id: `${FILE_ID}${key}` as Artifact['id'],
    kind: kindOf(file.kind),
    title: file.title ?? loadStory().budget.file.title,
    hash: createHash('sha256')
      .update(canonicalize([key, state.version, file]))
      .digest('hex'),
    privacy: 'private_no_train',
    ...(PEOPLE.has(madeBy) ? {} : { producer }),
    madeBy,
    pinned: false,
    ...state,
  };
};

/** In the order of the story. */
export const makeFiles = (story: Story, at: Millis): Artifact[] =>
  Object.entries(story.files).flatMap(([key, told]) => makeFile(key, told, at) ?? []);
