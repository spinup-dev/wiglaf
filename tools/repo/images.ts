// Which images a Dockerfile or a compose file asks for, for check:stack (STK-1).
import { type Entry, entriesOf, unquote } from './compose.ts';

export type Image = { image: string; tag?: string | undefined };

/** Puts what is known in place of a name: the value of its ARG, or else what stands in when nothing is set, as in ${NODE:-node:20}. */
const filled = (image: string, known: Map<string, string>): string => {
  const next = image.replace(
    /\$\{(\w+)(?::?-([^${}]*))?\}|\$(\w+)/g,
    (whole, name, standIn, short) => known.get(name ?? short) ?? standIn ?? whole,
  );
  return next === image ? next : filled(next, known);
};

/** docker.io/library/postgres:17@sha256:... is postgres, 17. A name that stays open, such as ${VERSION:?}, becomes $VERSION. */
const parts = (whole: string): Image => {
  const short = whole.replace(/\$\{(\w+)[^}]*\}/g, '$$$1').replace(/^docker\.io\/(library\/)?/, '');
  const [, image = short, tag] = /^([^@]+?)(?::([^:/@]+))?(?:@.+)?$/.exec(short) ?? [];
  return { image, tag };
};

/** One of ours gets its name and its version at a release. So it begins with an open name, and no version stands beside it. */
const isOurs = (whole: string): boolean => {
  const { image, tag } = parts(whole);
  return image.startsWith('$') && !whole.includes('@') && (!tag || /^v?\$/.test(tag));
};

const toImages = (refs: string[]): Image[] =>
  refs
    .map((ref) => ref.trim())
    .filter((whole) => whole && !/^\d+$/.test(whole) && !isOurs(whole))
    .map(parts);

const isCompose = (path: string): boolean => /(^|\/)(docker-)?compose[^/]*\.ya?ml$/.test(path);

/** Joins a Dockerfile's continued lines into one line per instruction. */
const joinedLines = (text: string): string[] => {
  const out: string[] = [];
  let current = '';
  for (const line of text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')) {
    // Docker passes over a comment and an empty line, also between two halves of an instruction.
    if (/^\s*(#|$)/.test(line)) continue;
    current = current ? `${current}${line}` : line;
    if (/\\[ \t]*$/.test(current)) {
      current = current.replace(/\\[ \t]*$/, '');
      continue;
    }
    out.push(current);
    current = '';
  }
  if (current) out.push(current);
  return out;
};

type Instruction = { word: string; rest: string };

const instructions = (text: string): Instruction[] =>
  joinedLines(text).flatMap((line) => {
    const trimmed = line.trim();
    if (!trimmed) return [];
    const match = /^([A-Za-z]+)\s*(.*)$/.exec(trimmed);
    return match?.[1] ? [{ word: match[1].toUpperCase(), rest: match[2] ?? '' }] : [];
  });

const argPair = (rest: string, known: Map<string, string>): [string, string] | undefined => {
  const match = /^([A-Za-z_]\w*)(?:=(.*))?$/.exec(rest.trim());
  const name = match?.[1];
  if (!name) return undefined;
  if (match[2] === undefined) {
    const old = known.get(name);
    return old === undefined ? undefined : [name, old];
  }
  const raw = match[2].trim();
  return [name, raw ? filled(unquote(raw), known) : ''];
};

type State = {
  global: Map<string, string>;
  stage: Map<string, string>;
  steps: Set<string>;
  refs: string[];
  started: boolean;
};

/** A name is a step only once a line above has made it. So the first node in "FROM node AS node" is still the image. */
const addRef = (state: State, ref: string): void => {
  if (!state.steps.has(ref.trim().toLowerCase())) state.refs.push(ref);
};

const FROM = /^(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/i;
const fromOf = (rest: string, state: State): void => {
  const match = FROM.exec(rest.trim());
  const base = match?.[1];
  if (!base) return;
  state.started = true;
  state.stage = new Map(state.global);
  addRef(state, filled(unquote(base), state.global));
  if (match[2]) state.steps.add(match[2].toLowerCase());
};

const COPY_FROM = /--from=["']?([^\s"']+)/i;
const MOUNT_FROM = /--mount=[^\s]*?\bfrom=(["']?)([^\s,"']+)/gi;
const refsOf = (word: string, rest: string, known: Map<string, string>): string[] => {
  if (word === 'COPY') {
    const found = COPY_FROM.exec(rest)?.[1];
    return found ? [filled(found, known)] : [];
  }
  if (word !== 'RUN') return [];
  return [...rest.matchAll(MOUNT_FROM)].flatMap((match) => (match[2] ? [filled(match[2], known)] : []));
};

const applyInstruction = (state: State, { word, rest }: Instruction): void => {
  if (word === 'ARG') {
    const known = state.started ? state.stage : state.global;
    const pair = argPair(rest, known);
    if (pair) known.set(pair[0], pair[1]);
  } else if (word === 'FROM') {
    fromOf(rest, state);
  } else {
    for (const ref of refsOf(word, rest, state.stage)) addRef(state, ref);
  }
};

const dockerImages = (text: string): Image[] => {
  const state: State = { global: new Map(), stage: new Map(), steps: new Set(['scratch']), refs: [], started: false };
  for (const instruction of instructions(text)) applyInstruction(state, instruction);
  return toImages(state.refs);
};

/** Maps where a key called image is someone's own word. */
const FREE_WORDS = new Set(['environment', 'labels']);
/** An image counts wherever it's written, since a service may take it from an anchor. A service can itself be called labels. */
const isImage = ({ path }: Entry): boolean =>
  path.at(-1) === 'image' && !path.slice(path[0] === 'services' ? 2 : 1, -1).some((key) => FREE_WORDS.has(key));

const composeImages = (text: string): Image[] => {
  const entries = entriesOf(text);
  const inline = entries.filter(({ path }) => path.at(-1) === 'dockerfile_inline');
  return [
    ...toImages(entries.filter(isImage).map(({ value }) => filled(value, new Map()))),
    ...inline.flatMap(({ value }) => dockerImages(value)),
  ];
};

/** Every image of someone else. A name from "AS build", and the number of a step, is none. */
export const imagesIn = (path: string, text: string): Image[] =>
  isCompose(path) ? composeImages(text) : dockerImages(text);
