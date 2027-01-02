// The same person in two workspaces. Everything has the same id in both and other words, so a page that keeps an answer
// of the first and shows it in the second is found out.
import type { Me } from '../../../contracts/protocol/client.ts';
import type { Settings } from '../../../contracts/protocol/commands-settings.ts';
import type { Language } from '../../../contracts/protocol/ids.ts';
import { type LanternWorld, makeLanternWorld } from '../../../packages/testkit/world/index.ts';
import type { Given } from './app.ts';

export const lantern = (): LanternWorld => makeLanternWorld();

/** Where words that someone wrote stand. Ids, addresses and the names of people stay as they are: the world is asked by them. */
const WORDS = new Set(['title', 'line', 'text', 'lines', 'label', 'purpose', 'job', 'short', 'detail']);
const NAMED = new Set(['helpers', 'channels', 'computers', 'connections', 'files']);
type Mark = { mark: string; isWord?: boolean; isNamed?: boolean };
const marked = (value: unknown, { mark, isWord = false, isNamed = false }: Mark): unknown => {
  if (typeof value === 'string') return isWord ? `${value} (${mark})` : value;
  if (Array.isArray(value)) return value.map((one) => marked(one, { mark, isWord, isNamed }));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inside]) => [
      key,
      marked(inside, {
        mark,
        isWord: WORDS.has(key) || (isNamed && key === 'name'),
        isNamed: key === 'people' ? false : isNamed || NAMED.has(key),
      }),
    ]),
  );
};

export const FIRST = { name: 'Lantern Events', words: /lantern/i };
export const SECOND = { id: 'ws_harbour', name: 'Harbour Weddings', words: /harbour/i };
/** Lantern Events, where every word of the workspace says so, and Harbour Weddings, where none does. */
export const twoWorlds = (): { first: LanternWorld; second: LanternWorld } => {
  const first = marked(lantern(), { mark: 'Lantern' }) as LanternWorld;
  const other = marked(lantern(), { mark: 'Harbour' }) as LanternWorld;
  const text = JSON.stringify({ ...other, workspace: { ...other.workspace, id: SECOND.id, name: SECOND.name } });
  return { first, second: JSON.parse(text.replaceAll('Lantern', 'Harbour').replaceAll('lantern', 'harbour')) };
};

/** The person's own settings, all of them, with the theme and the language that a test picks. */
const settings = (theme: Settings['theme'], language: Language): Settings => ({
  language,
  timeZone: 'Asia/Kolkata',
  theme,
  brief: null,
  quiet: null,
  checkIns: 'off',
  dayEnd: null,
  notifyVia: [],
  notifyReady: 'mine',
  suggestTasks: false,
  liveScreens: true,
  sharePlace: null,
  pinnedBlocks: [],
  modelSources: ['house'],
  modelsOff: [],
  memoryOn: true,
  habitsOn: false,
  helpImprove: false,
});
export type Pick = { theme?: Settings['theme']; language?: Language; live?: boolean };
/** What a test hands to the app: Lantern Events, as the person likes to see it. */
export const given = ({ theme = 'dark', language = 'en', live = false }: Pick = {}, world = lantern()): Given => ({
  world,
  with: { me: { language } satisfies Partial<Me> },
  answers: {
    'settings.get': { kind: 'done', output: settings(theme, language) },
    'devices.set_push': { kind: 'done', output: { id: 'device_browser' } },
  },
  live,
});
