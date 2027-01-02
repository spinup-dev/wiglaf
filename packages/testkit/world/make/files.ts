import {
  ARTIFACT_KINDS,
  type Artifact,
  type ArtifactKind,
  type Millis,
  type Ref,
} from '../../../protocol/src/index.ts';
import { hasCome, isOver, momentOf } from '../clock.ts';
import { fileHashes } from '../generated.ts';
import { refOf } from '../items.ts';
import { loadStory, type Story, type StoryFile } from '../story.ts';
import { MEERA, type Owned, type Whose } from '../whose.ts';
import { onlyVersion, versionsOf } from './versions.ts';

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

/** Which version is there at one minute, and since when. Nothing, when the file isn't there yet.
 *  A version of a page goes online with a yes, so like every yes it counts from the minute after. */
const stateAt = (key: string, file: StoryFile, at: Millis): { version: number; updatedAt: Millis } | undefined => {
  if (file.versions) {
    const isThere = file.kind === 'site' ? isOver : hasCome;
    const last = versionsOf(file).findLast((version) => isThere(at, version.at));
    return last && { version: last.n, updatedAt: momentOf(last.at) };
  }
  const changed = momentOf(changedAt(file));
  const born = momentOf(BORN[key] ?? changedAt(file));
  return born > at ? undefined : { version: onlyVersion(file), updatedAt: changed <= at ? changed : born };
};

const hashOf = (key: string, version: number): string => {
  const hash = fileHashes[`${key} ${version}`];
  if (!hash) throw new Error(`gen.ts made no hash for version ${version} of "${key}"`);
  return hash;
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
    hash: hashOf(key, state.version),
    privacy: 'private_no_train',
    ...(PEOPLE.has(madeBy) ? {} : { producer }),
    madeBy,
    pinned: false,
    ...state,
  };
};

/** What others were given besides the files of the channel. All three write on the whiteboard, and Dev gets the sales page by link. */
const GIVEN: Readonly<Record<string, (story: Story) => Whose>> = {
  'seating-ideas': ({ channel }) => channel.people,
  'weekly-sales': () => ['Meera', 'Dev'],
};
/** A file is Meera's alone, unless the story says that she shared it. */
const whoseFile = (story: Story, key: string, { title }: Artifact, at: Millis): Whose => {
  const since = story.files[key]?.shared?.at;
  const isInChannel = story.channel.files.includes(title) && (since === undefined || isOver(at, since));
  return isInChannel ? story.channel.people : (GIVEN[key]?.(story) ?? MEERA);
};

/** In the order of the story. */
export const makeFiles = (story: Story, at: Millis): Owned<Artifact>[] =>
  Object.entries(story.files).flatMap(([key, told]) => {
    const it = makeFile(key, told, at);
    return it ? { whose: whoseFile(story, key, it, at), it } : [];
  });
