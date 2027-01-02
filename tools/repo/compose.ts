// The small part of YAML that check:stack reads from Compose files: keys, scalars, anchors, block values and flow collections.
// It follows no alias to a whole map: what an anchor holds is listed where it's written.

export type Entry = { path: string[]; value: string };

/** A key that is still open. While it has no value, one may follow on the next line. */
type Frame = { indent: number; key: string; waits: boolean; anchor: string | null };
/** What is still to be read, the keys above it, and what was found. */
type Context = { lines: string[]; frames: Frame[]; entries: Entry[]; anchors: Map<string, string> };
type Anchored = { anchor: string | null; rest: string };
type Line = { indent: number; text: string };

/** A quote opens a text only where a value can begin, so the one in "it's" is a letter like any other. */
const QUOTED = String.raw`(?<=^|[\s,:{[])(?:"(?:\\.|[^"\\])*"|'(?:[^']|'')*')`;
const QUOTES = new RegExp(QUOTED, 'g');
const FLOW_TOKEN = new RegExp(String.raw`${QUOTED}|[{}[\],]`, 'g');
const QUOTED_KEY = /^("(?:\\.|[^"\\])*"|'(?:[^']|'')*')\s*:\s*(.*)$/;
const PLAIN_KEY = /^([^\s"'].*?)\s*:(?:\s+|(?=[[{])|$)(.*)$/;

const indentOf = (line: string): number => /^ */.exec(line)?.[0].length ?? 0;
const isFlow = (value: string): boolean => /^[{[]/.test(value);
const isBlock = (value: string): boolean => /^[|>](?:[+-][1-9]?|[1-9][+-]?)?$/.test(value);

/** Text before a comment that stands outside quotes. */
const withoutComment = (line: string): string => {
  const hash = line.replace(QUOTES, (quoted) => '"'.repeat(quoted.length)).search(/(^|\s)#/);
  return hash < 0 ? line : line.slice(0, hash);
};

export const unquote = (value: string): string => {
  const text = value.trim();
  const quote = text[0];
  if (quote !== '"' && quote !== "'") return text;
  const end = text.indexOf(quote, 1);
  return end < 0 ? text : text.slice(1, end);
};

const takeAnchor = (value: string): Anchored => {
  const match = /^&(\S+)\s*(.*)$/.exec(value.trim());
  return match ? { anchor: match[1] ?? null, rest: match[2] ?? '' } : { anchor: null, rest: value.trim() };
};

/** The key and the rest of a "key: value" text, or nothing when it's no pair. node:20 is none, and neither is {image: node:20}. */
const splitKey = (text: string): [string, string] | undefined => {
  if (isFlow(takeAnchor(text).rest)) return undefined;
  const match = QUOTED_KEY.exec(text) ?? PLAIN_KEY.exec(text);
  return match?.[1] ? [unquote(match[1]), (match[2] ?? '').trim()] : undefined;
};

const record = (ctx: Context, path: string[], value: string, anchor: string | null): void => {
  if (anchor) ctx.anchors.set(anchor, value);
  ctx.entries.push({ path, value });
};

const scalar = (text: string, anchors: Map<string, string>): string =>
  text.startsWith('*') ? (anchors.get(text.slice(1)) ?? text) : unquote(text);

const flowTokens = (text: string): { token: string; at: number; depth: number }[] => {
  let depth = 0;
  return [...text.matchAll(FLOW_TOKEN)].map((match) => {
    const token = match[0];
    if (token === '{' || token === '[') depth++;
    if (token === '}' || token === ']') depth--;
    return { token, at: match.index, depth };
  });
};
const isOpen = (text: string): boolean => (flowTokens(text).at(-1)?.depth ?? 0) > 0;

/** What stands between the commas of "{a: 1, b: {c: 2}}", each item whole. */
const flowItems = (text: string): string[] => {
  const body = text.slice(1, text.search(/[}\]][^}\]]*$/));
  const commas = flowTokens(body).filter(({ token, depth }) => token === ',' && depth === 0);
  const starts = [0, ...commas.map(({ at }) => at + 1)];
  return starts.map((start, i) => body.slice(start, commas[i]?.at).trim()).filter(Boolean);
};

/** Lists a value that stands on one line: a scalar, or a whole flow collection. */
const scanValue = (value: string, path: string[], ctx: Context): void => {
  const { anchor, rest } = takeAnchor(value);
  if (!isFlow(rest)) {
    if (rest) record(ctx, path, scalar(rest, ctx.anchors), anchor);
    return;
  }
  for (const item of flowItems(rest)) {
    const pair = splitKey(item);
    if (pair) scanValue(pair[1], [...path, pair[0]], ctx);
    else scanValue(item, path, ctx);
  }
};

/** Takes the lines of a block value off the front. */
const takeBlock = (lines: string[], parentIndent: number, header: string): string => {
  const end = lines.findIndex((line) => line.trim() && indentOf(line) <= parentIndent);
  const body = lines.splice(0, end < 0 ? lines.length : end);
  const indent = Math.min(...body.filter((line) => line.trim()).map(indentOf));
  const content = body.map((line) => (line.trim() ? line.slice(indent) : ''));
  const joined = header.startsWith('>') ? content.filter(Boolean).join(' ') : content.join('\n');
  return joined.replace(/\n+$/, '');
};

/** Takes the next line off the front, with the rest of a flow collection that it opens. The dash of a list counts as space. */
const takeLine = (lines: string[]): Line => {
  const clean = withoutComment(lines.shift() ?? '').trimEnd();
  const spaced = clean.replace(/^(?: *- +)+/, (dashes) => ' '.repeat(dashes.length));
  let text = spaced.trim();
  const value = takeAnchor(splitKey(text)?.[1] ?? text).rest;
  while (isFlow(value) && lines.length && isOpen(text)) text += ` ${withoutComment(lines.shift() ?? '').trim()}`;
  return { indent: indentOf(spaced), text };
};

const isNoContent = (text: string): boolean => !text || text === '---' || text === '...';

const pathOf = ({ frames }: Context): string[] => frames.map((frame) => frame.key);

/** A line that is no pair: the value of the key above it, or a flow collection or a block in a list. */
const scanLoose = ({ indent, text }: Line, ctx: Context): void => {
  const above = ctx.frames.at(-1);
  const { anchor, rest } = takeAnchor(text);
  if (isBlock(text)) {
    takeBlock(ctx.lines, above?.indent ?? -1, text);
  } else if (isFlow(rest)) {
    scanValue(text, pathOf(ctx), ctx);
  } else if (above?.waits && indent > above.indent) {
    record(ctx, pathOf(ctx), scalar(rest, ctx.anchors), anchor ?? above.anchor);
    above.waits = false;
  }
};

const scanPair = ({ indent }: Line, [key, value]: [string, string], ctx: Context): void => {
  const path = [...pathOf(ctx), key];
  const { anchor, rest } = takeAnchor(value);
  if (isBlock(rest)) record(ctx, path, takeBlock(ctx.lines, indent, rest), anchor);
  else scanValue(value, path, ctx);
  ctx.frames.push({ indent, key, waits: !rest, anchor });
};

const scanLine = (line: Line, ctx: Context): void => {
  if (isNoContent(line.text)) return;
  ctx.frames = ctx.frames.filter((frame) => frame.indent < line.indent);
  const pair = splitKey(line.text);
  if (pair) scanPair(line, pair, ctx);
  else scanLoose(line, ctx);
};

/** Every key path and scalar value of a Compose file, with anchored scalars and block values already resolved. */
export const entriesOf = (text: string): Entry[] => {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const ctx: Context = { lines, frames: [], entries: [], anchors: new Map() };
  while (lines.length) scanLine(takeLine(lines), ctx);
  return ctx.entries;
};
