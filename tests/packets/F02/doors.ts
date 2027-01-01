// Each door of contracts/protocol/services.ts: where it lies, who owns it, and what each thing behind it does while nobody has built it.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserDriver, SandboxDriver } from '../../../contracts/protocol/compute.ts';
import { CREATED_BY, type Doors } from '../../../contracts/protocol/services.ts';
import { HERE } from './built.ts';

/** With a Result it gives back the error. Without one it throws the same words. What isn't a function is simply there. */
export type Says = 'result' | 'throws' | 'there';
type SaysOf<F> = F extends (...args: never[]) => infer R
  ? Awaited<R> extends { ok: boolean }
    ? 'result'
    : 'throws'
  : 'there';
type OneOf<T> = T extends readonly (infer One)[] ? One : T;
/** The compiler works out the right word for each, and leaves none out. What a door may leave away isn't asked for. */
type Answers<T> = { readonly [K in keyof T as Record<never, never> extends Pick<T, K> ? never : K]-?: SaysOf<T[K]> };

const SANDBOX: Answers<SandboxDriver> = {
  id: 'there',
  provision: 'result',
  start: 'result',
  exec: 'result',
  list: 'result',
  read: 'result',
  write: 'result',
  remove: 'result',
  load: 'result',
  snapshot: 'result',
  stop: 'result',
  destroy: 'result',
  machines: 'result',
};
const BROWSER: Answers<BrowserDriver> = {
  id: 'there',
  can: 'there',
  open: 'result',
  text: 'result',
  screenshot: 'result',
  click: 'result',
  type: 'result',
  press: 'result',
  scroll: 'result',
  back: 'result',
  blockedBy: 'result',
  stop: 'result',
};
const ANSWERS: { readonly [D in keyof Doors]: Answers<OneOf<Doors[D]>> } = {
  access: { require: 'result', shut: 'throws' },
  sessions: { caller: 'result', end: 'throws', welcome: 'result' },
  gate: { decide: 'throws' },
  redactor: { clean: 'throws', stream: 'throws' },
  net: { fetch: 'result' },
  bus: { run: 'throws', list: 'throws' },
  actors: { send: 'result', run: 'throws', request: 'result', receipt: 'result', drop: 'throws', destroy: 'result' },
  router: { stream: 'result' },
  catalog: { candidates: 'throws', profile: 'throws', refresh: 'result' },
  prompt: { build: 'throws', shorten: 'result', outside: 'throws' },
  tools: { fixed: 'throws', find: 'throws', get: 'result' },
  connectors: { id: 'there', scopes: 'there', tools: 'throws', limits: 'result', changes: 'result', health: 'result' },
  memory: { find: 'throws', save: 'result', fix: 'result', forget: 'result' },
  quota: { take: 'result' },
  runs: { start: 'result', control: 'result', tell: 'result', watch: 'throws', frame: 'throws' },
  watches: { set: 'result', remove: 'result', runNow: 'result', pauseAll: 'throws' },
  swarm: { run: 'result' },
  workflows: { start: 'result', resume: 'result', stop: 'result' },
  hands: {
    pickTier: 'throws',
    take: 'result',
    again: 'result',
    handOver: 'result',
    used: 'result',
    stop: 'result',
    destroy: 'result',
    sweep: 'throws',
  },
  control: { ask: 'result', take: 'result', input: 'result', handBack: 'result', helperMayLook: 'throws' },
  pictures: { watch: 'throws', signal: 'result', keep: 'throws' },
  store: { put: 'throws', get: 'result', signedUrl: 'throws', delete: 'throws', deleteAll: 'throws' },
  files: { get: 'result', read: 'result', save: 'result', upload: 'result', versions: 'throws', goBack: 'result' },
  exporters: { as: 'there', kinds: 'there', write: 'result' },
  sites: { publish: 'result', takeDown: 'result' },
  screens: { make: 'result', change: 'result' },
  screenChecker: { check: 'throws' },
  search: { put: 'throws', remove: 'throws', find: 'throws' },
  vault: { begin: 'result', finish: 'result', withToken: 'result', disconnect: 'result' },
  budget: { hold: 'result', within: 'result', takeUnits: 'result', recordOwnUse: 'throws' },
  audit: { append: 'throws' },
  notifier: { notify: 'throws', clear: 'throws' },
  mailer: { send: 'result' },
  speech: { write: 'result' },
  adapters: {
    provider: 'there',
    verify: 'throws',
    externalId: 'throws',
    parse: 'result',
    render: 'throws',
    send: 'result',
  },
  plugins: { install: 'result', update: 'result', remove: 'result' },
  scanner: { scan: 'result', takeBack: 'throws' },
  retention: { sweep: 'result', deleteWorkspace: 'result', deletePerson: 'result' },
  plans: { limits: 'throws', changed: 'throws' },
  payments: { openCheckout: 'result', openPortal: 'result', overview: 'result', setSeats: 'result', parse: 'result' },
  portability: { exportAll: 'result', bringIn: 'result' },
};

export type Door = {
  folder: string;
  makes: string;
  owner: string;
  /** Its type, as another package would write it. */
  type: string;
  answers: Readonly<Record<string, Says>>;
  /** It gives several at once, such as one exporter for each kind of file. */
  isList: boolean;
};

const { packets } = JSON.parse(readFileSync(join(HERE, 'build/packets.json'), 'utf8')) as {
  packets: { id: string; owns: string[] }[];
};
/** "K24, K25, K26" and "C01 to C07" are several packets, each with a folder of its own. */
const isAmong = (id: string, ids: string): boolean => {
  const [from = '', to] = ids.split(' to ');
  return to ? id >= from && id <= to : ids.split(', ').includes(id);
};
const foldersOf = (folder: string, ids: string): { folder: string; owner: string }[] => {
  if (!folder.endsWith('/*')) return [{ folder, owner: ids }];
  const top = folder.slice(0, -1);
  return packets
    .filter(({ id }) => isAmong(id, ids))
    .flatMap(({ id, owns }) => owns.filter((own) => own.startsWith(top)).map((own) => ({ folder: own, owner: id })));
};

const listed = (Object.keys(CREATED_BY) as (keyof Doors)[]).flatMap((name): Door[] => {
  const [folder, makes, ids] = CREATED_BY[name];
  const isOneOfMany = folder.endsWith('/*');
  const type = isOneOfMany ? `Doors['${name}'][number]` : `Doors['${name}']`;
  return foldersOf(folder, ids).map((place) => ({
    ...place,
    makes,
    type,
    answers: ANSWERS[name],
    isList: name === 'exporters',
  }));
});
/** The drivers stand in the comment under CREATED_BY: "made the same way, by folder". */
const driver = (folder: string, owner: string, type: 'SandboxDriver' | 'BrowserDriver'): Door => ({
  folder: `packages/${folder}`,
  owner,
  makes: 'createDriver',
  type,
  answers: type === 'SandboxDriver' ? SANDBOX : BROWSER,
  isList: false,
});
export const DOORS: readonly Door[] = [
  ...listed,
  driver('sandbox-zeish', 'S02', 'SandboxDriver'),
  driver('sandbox-quick', 'S03', 'SandboxDriver'),
  driver('sandbox-companion', 'D06', 'SandboxDriver'),
  driver('browser-cloud', 'S06', 'BrowserDriver'),
  driver('browser-fetch', 'S07', 'BrowserDriver'),
  driver('browser-vm', 'S08', 'BrowserDriver'),
];

const { merged } = JSON.parse(readFileSync(join(HERE, 'build/ledger.json'), 'utf8')) as { merged: string[] };
let titles: string | undefined;
const history = (): string => {
  titles ??= spawnSync('git', ['log', '--format=%s'], { cwd: HERE, encoding: 'utf8', maxBuffer: 1e8 }).stdout ?? '';
  return titles;
};
/** Once the owner has built it, or is building it on this branch, it no longer says "not built". The ledger learns that only after the merge bot
 *  has run these tests on the two together, so the titles of the commits count too: "K05-build: ..." and "Take K05-build (...)". */
export const isOwnersNow = (owner: string): boolean =>
  merged.includes(`${owner}-build`) || new RegExp(`^(Take )?${owner}-build\\b`, 'm').test(history());
