// The parts of design/story.json that the world is made from. gen.ts brings the story in, because no code may import
// design/, and a page in a browser can't read a file.
import { told } from './generated.ts';

type Step = readonly [title: string, found: string];
type Vendor = { name: string; person?: string; email?: string };
type Customer = readonly [name: string, stage: string, who: string, next: string, worth: number];

export type StoryWorking = {
  id: string;
  title: string;
  helper: string;
  line: string;
  now: number;
  of: number;
  spent: number;
  cap: number;
  started: string;
  every?: string;
  steps?: readonly Step[];
  note?: { at: string; text: string };
  states?: readonly (readonly [time: string, line: string])[];
};
export type StoryMail = {
  from: string;
  at: string;
  subject: string;
  body: string;
  needsAnswer?: boolean;
  shownFrom?: string;
  inThread?: string;
  email?: string;
  draft?: string;
  draftNote?: string;
};
export type StoryFile = {
  kind: string;
  title?: string;
  by?: string;
  changed?: string;
  saved?: string;
  savedAt?: string;
  finished?: string;
  sent?: string;
  at?: string;
  readAt?: string;
  version?: number;
  madeOn?: string;
  shared?: { at: string };
  versions?: readonly (readonly (string | number)[])[];
};
export type StoryComputer = {
  id: string;
  name: string;
  kind: 'task' | 'browser' | 'kept' | 'own';
  state: 'running' | 'stopped' | 'connected';
  helper?: string;
  task?: string;
  doing?: string;
  since?: string;
  spent?: number;
  stops?: string;
  running?: readonly Step[];
  port?: number;
};
type StoryMemory = { text: string; from: string; on: string; guess?: boolean };

/** The parts of the story that the world is made from. */
export type Story = {
  workspace: { name: string; city: string; timeZone: string; money: string; now: string };
  people: readonly { name: string; email: string; role: 'owner' | 'admin' | 'member'; state?: string }[];
  vendors: readonly Vendor[];
  helpers: readonly { name: string; trade: string; job: string; short: string; tools: readonly string[] }[];
  launch: { date: string; time: string; title: string; seats: number; signedUp: number; vegetarian: number };
  tasks: {
    needsYou: readonly { id: string; title: string; line: string }[];
    working: readonly StoryWorking[];
    ready: readonly { id: string; title: string; helper: string; line: string; finished: string }[];
    waiting: readonly { id: string; title: string; line: string; since: string }[];
    upNext: {
      suggested: readonly { title: string; why: string; because?: string; would?: readonly string[] }[];
      yours: readonly (readonly [title: string, due: string])[];
    };
  };
  approval: {
    title: string;
    why: string;
    expires: string;
    from: string;
    to: readonly string[];
    cc: readonly string[];
    subject: string;
    body: string;
    unusual: string;
    yes: string;
  };
  venues: readonly { name: string; seats: number; cost: number }[];
  venueRules: { visit: string };
  budget: {
    limit: number;
    total: number;
    rows: readonly (readonly [item: string, who: string, cost: number | null, note: string])[];
    run: { helper: string; now: number; of: number; spent: number; steps: readonly Step[] };
    at1415: {
      flowers: number;
      settled: number;
      waiting: number;
      free: number;
      waitingOn: readonly (readonly [who: string, what: string, since: string, worth: number])[];
    };
    file: { title: string };
  };
  menu: { total: number; people: number; picked: string };
  mail: readonly StoryMail[];
  channel: {
    name: string;
    people: readonly string[];
    helpers: readonly string[];
    messages: readonly (readonly [who: string, time: string, text: string])[];
    votes: { on: string; mark: string; by: readonly string[] };
    howToWork: string;
    files: readonly string[];
  };
  files: Readonly<Record<string, StoryFile>>;
  customers: readonly Customer[];
  customerDetail: { proposal: Readonly<Record<string, readonly [from: string, to: string]>> };
  invoices: { total: number; rows: readonly (readonly [who: string, amount: number, when: string])[] };
  week: Readonly<Record<string, readonly (readonly [from: string, until: string, title: string, who: string])[]>>;
  runsByItself: readonly (readonly [title: string, words: string])[];
  connections: {
    connected: readonly (readonly [name: string, line: string])[];
    gmail: { lastUsed: readonly (readonly [line: string, time: string])[] };
    drive: { readAt: string };
  };
  spend: {
    today: number;
    dayLimit: number;
    month: number;
    monthLimit: number;
    taskLimit: number;
    parts: Readonly<Record<string, number>>;
    computers: readonly [used: string, stop: string];
    browsers: readonly [used: string, stop: string];
    resets: string;
    last28days: { columns: readonly string[]; rows: readonly (readonly [day: string, ...usd: number[]])[] };
    byPerson: readonly (readonly [name: string, usd: number, cap: number])[];
  };
  signUpsADay: readonly number[];
  signUpDays: { days: readonly string[]; broken: readonly number[] };
  signUpsLastHour: { from: string; fiveMinutes: readonly number[]; sawAnError: number };
  activity: readonly (readonly [what: string, why: string, when: string])[];
  computers: { rows: readonly StoryComputer[] };
  sent: readonly { to: string; cc?: readonly string[]; at: string; subject?: string; body?: string; what?: string }[];
  channels: { vendors: { quietSince: string } };
  workflows: readonly {
    name: string;
    when: string;
    ran: number;
    steps: readonly Step[];
    runs: readonly (readonly [day: string, ...rest: string[]])[];
    firm: { how: string };
  }[];
  watches: readonly { name: string; helper: string; under: number }[];
  billing: {
    plan: string;
    people: number;
    each: number;
    next: readonly [day: string, usd: number];
    card: string;
    paid: readonly (readonly [day: string, usd: number])[];
    planHolds: { privateMessages: number; computers: string; browsers: string; files: string };
    used: { privateMessages: number; computers: string; browsers: string; files: string };
    trying: readonly [plan: string, until: string];
  };
  invitation: { to: string; role: 'member'; until: string };
  memory: { items: readonly StoryMemory[]; scout: readonly StoryMemory[] };
  helperPage: { helper: string; howItWorks: string; mayUse: readonly string[] };
  chat: {
    days: readonly {
      day: string;
      lines: readonly (readonly [time: string, who: string, text: string])[];
      did: readonly [line: string, lasted: string];
    }[];
  };
  plans: {
    Free: { privateMessages: number; computer: string; browser: string; files: string; madeApps: number };
  };
  brief: {
    at: string;
    title: string;
    line: string;
    items: readonly (readonly [text: string, detail: string, source: string])[];
  };
  live: {
    dev: { also: readonly (readonly [title: string, line: string])[] };
    ask: { nudges: readonly (readonly [who: string, text: string])[] };
    alarm: { at: string; said: string };
    night: { at: string; done: readonly string[]; tomorrow: readonly [time: string, title: string, line: string] };
    cab: { look: readonly (readonly [title: string, line: string])[] };
  };
};

export const loadStory = (): Story => told as Story;
