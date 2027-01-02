// The small part of YAML that check:stack reads from Compose files: keys, scalars, anchors, aliases and block values.

export type Entry = { path: string[]; value: string };

type Frame = { indent: number; key: string };
type Context = { entries: Entry[]; anchors: Map<string, string> };
type Anchored = { anchor: string | null; rest: string };

const indentOf = (line: string): number => /^ */.exec(line)?.[0].length ?? 0;

/** Text before a comment that stands outside quotes. */
const withoutComment = (line: string): string => {
  let at = 0;
  for (const match of line.matchAll(/"(?:\\.|[^"\\])*"|'[^']*'/g)) {
    const hash = line.slice(at, match.index).search(/(^|\s)#/);
    if (hash >= 0) return line.slice(0, at + hash);
    at = (match.index ?? 0) + match[0].length;
  }
  const hash = line.slice(at).search(/(^|\s)#/);
  return hash < 0 ? line : line.slice(0, at + hash);
};

const unquote = (value: string): string => {
  const text = value.trim();
  const quote = text[0];
  if (quote !== '"' && quote !== "'") return text;
  const end = text.indexOf(quote, 1);
  return end < 0 ? text : text.slice(1, end);
};

/** The key and the rest of a "key: value" line, or nothing when the line is no pair. */
const splitKey = (text: string): [string, string] | undefined => {
  const match = /^\s*("[^"]*"|'[^']*'|[^:]+?)\s*:\s*(.*)$/.exec(text);
  return match?.[1] ? [match[1].trim(), (match[2] ?? '').trim()] : undefined;
};

const takeAnchor = (value: string): Anchored => {
  const text = value.trim();
  if (!text.startsWith('&')) return { anchor: null, rest: text };
  const space = text.search(/\s/);
  return space < 0
    ? { anchor: text.slice(1), rest: '' }
    : { anchor: text.slice(1, space), rest: text.slice(space).trim() };
};

const isBlock = (value: string): boolean => /^[|>](?:[+-][1-9]?|[1-9][+-]?)?$/.test(value);

const blockValue = (
  lines: string[],
  start: number,
  parentIndent: number,
  header: string,
): { value: string; next: number } => {
  const body: string[] = [];
  let indent = Number.POSITIVE_INFINITY;
  let i = start;
  while (i < lines.length) {
    const raw = lines[i] ?? '';
    if (!raw.trim()) {
      body.push('');
      i++;
      continue;
    }
    const lead = indentOf(raw);
    if (lead <= parentIndent) break;
    indent = Math.min(indent, lead);
    body.push(raw);
    i++;
  }
  const content = body.map((line) => (line.trim() ? line.slice(Math.min(indent, line.length)) : ''));
  const joined = header.startsWith('>') ? content.filter(Boolean).join(' ') : content.join('\n');
  return { value: joined.replace(/\n+$/, ''), next: i };
};

const scalar = (value: string, anchors: Map<string, string>): string => {
  const text = value.trim();
  if (!text.startsWith('*')) return unquote(text);
  return anchors.get(text.slice(1)) ?? text;
};

const FLOW_TOKEN = /"(?:\\.|[^"\\])*"|'[^']*'|[{([]|[})]]|,/g;
const OPEN = new Set(['{', '(', '[']);
const CLOSE = new Set(['}', ')', ']']);

const splitFlow = (body: string): string[] => {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (const match of body.matchAll(FLOW_TOKEN)) {
    const token = match[0];
    if (token === ',' && depth === 0) {
      items.push(body.slice(start, match.index));
      start = (match.index ?? 0) + 1;
    } else if (OPEN.has(token)) {
      depth++;
    } else if (CLOSE.has(token)) {
      depth--;
    }
  }
  items.push(body.slice(start));
  return items.filter((item) => item.trim());
};

const scanFlow = (body: string, base: string[], ctx: Context): void => {
  for (const item of splitFlow(body)) {
    const pair = splitKey(item.trim());
    if (!pair) continue;
    const [rawKey, rawValue] = pair;
    const here = [...base, unquote(rawKey)];
    const value = rawValue.trim();
    if (value.startsWith('{') && value.endsWith('}')) scanFlow(value.slice(1, -1), here, ctx);
    else ctx.entries.push({ path: here, value: scalar(value, ctx.anchors) });
  }
};

const record = (ctx: Context, path: string[], value: string, anchor: string | null): void => {
  if (anchor) ctx.anchors.set(anchor, value);
  ctx.entries.push({ path, value });
};

type Read = { lines: string[]; index: number; indent: number; taken: Anchored; ctx: Context; here: string[] };
const readValue = ({ lines, index, indent, taken, ctx, here }: Read): { next: number } => {
  if (isBlock(taken.rest)) {
    const block = blockValue(lines, index, indent, taken.rest);
    record(ctx, here, block.value, taken.anchor);
    return { next: block.next };
  }
  if (taken.rest.startsWith('{') && taken.rest.endsWith('}')) {
    scanFlow(taken.rest.slice(1, -1), here, ctx);
    return { next: index };
  }
  if (taken.rest) record(ctx, here, scalar(taken.rest, ctx.anchors), taken.anchor);
  return { next: index };
};

const ignoredLine = (trimmed: string): boolean => !trimmed || trimmed === '---' || trimmed === '...';

const trimPath = (path: Frame[], indent: number): void => {
  while (path.length && (path.at(-1)?.indent ?? -1) >= indent) path.pop();
};

/** Every key path and scalar value of a Compose file, with anchors and block values already resolved. */
export const entriesOf = (text: string): Entry[] => {
  const lines = text.replace(/^\uFEFF/, '').split('\n');
  const ctx: Context = { entries: [], anchors: new Map() };
  const path: Frame[] = [];
  let i = 0;
  while (i < lines.length) {
    const clean = withoutComment(lines[i] ?? '').trimEnd();
    i++;
    const trimmed = clean.trim();
    if (ignoredLine(trimmed)) continue;
    const indent = indentOf(clean);
    const pair = splitKey(clean.slice(indent));
    if (!pair) continue;
    const [rawKey, rawValue] = pair;
    trimPath(path, indent);
    const here = [...path.map((frame) => frame.key), unquote(rawKey)];
    const value = readValue({ lines, index: i, indent, taken: takeAnchor(rawValue), ctx, here });
    i = value.next;
    path.push({ indent, key: here.at(-1) ?? '' });
  }
  return ctx.entries;
};
