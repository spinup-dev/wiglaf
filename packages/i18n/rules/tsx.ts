import { skipNonCode } from './lexical.ts';

export type JsSlot = { text: string; pos: number };
export type ExprPart = { kind: 'js'; slot: JsSlot } | { kind: 'element'; element: JsxElement };
export type JsxAttr = {
  name: string;
  kind: 'string' | 'expr' | 'bare' | 'spread';
  text?: string;
  pos: number;
  parts?: ExprPart[];
};
export type JsxChild =
  | { kind: 'text'; text: string; pos: number }
  | { kind: 'expr'; inner: string; pos: number; parts: ExprPart[] }
  | { kind: 'element'; element: JsxElement };
export type JsxElement = { tag: string; attrs: JsxAttr[]; children: JsxChild[]; pos: number };
export type ParsedTsx = { elements: JsxElement[]; jsRanges: JsSlot[] };

/** The props whose value a person sees or hears. */
export const VISIBLE_PROPS: ReadonlySet<string> = new Set([
  'label',
  'title',
  'placeholder',
  'alt',
  'aria-label',
  'accessibilityLabel',
  'children',
]);

type Ctx = { source: string; ranges: JsSlot[] };

const OPEN_START = /^<(?:>|[A-Za-z_$][\w.$:-]*(?=[\s/>]))/;
const TAG_NAME = /^<([A-Za-z_$][\w.$:-]*)/;
const GENERIC_NAME = /^<[A-Za-z_$][\w$]*/;
const JSX_WORDS = new Set([
  'return',
  'yield',
  'await',
  'case',
  'default',
  'else',
  'do',
  'throw',
  'typeof',
  'void',
  'delete',
  'new',
  'in',
  'of',
]);

const skipSpace = (source: string, start: number): number => {
  let i = start;
  while (/\s/.test(source[i] ?? '')) i++;
  return i;
};

const isGenericAt = (source: string, start: number): boolean => {
  const match = GENERIC_NAME.exec(source.slice(start));
  if (!match) return false;
  const rest = source.slice(start + match[0].length);
  return /^\s+extends\b/.test(rest) || /^\s*,/.test(rest) || /^\s*=(?!=)/.test(rest);
};

const NO_JSX_BEFORE = new Set([')', ']', "'", '"', '`', '.']);

const prevAllowsJsx = (source: string, start: number): boolean => {
  let i = start - 1;
  while (i >= 0 && /\s/.test(source[i] ?? '')) i--;
  if (i < 0) return true;
  const c = source[i] ?? '';
  if (!/[\w$]/.test(c)) return !NO_JSX_BEFORE.has(c);
  let j = i;
  while (j >= 0 && /[\w$]/.test(source[j] ?? '')) j--;
  return JSX_WORDS.has(source.slice(j + 1, i + 1));
};

const isTagStart = (source: string, start: number): boolean => {
  if (source[start] !== '<' || source.startsWith('</', start)) return false;
  return OPEN_START.test(source.slice(start));
};

const isJsxStart = (source: string, start: number): boolean =>
  isTagStart(source, start) && !isGenericAt(source, start) && prevAllowsJsx(source, start);

const slotOf = (ctx: Ctx, from: number, to: number): JsSlot | undefined => {
  if (to <= from) return undefined;
  const slot = { text: ctx.source.slice(from, to), pos: from };
  ctx.ranges.push(slot);
  return slot;
};

const pushRange = (ctx: Ctx, from: number, to: number): void => {
  slotOf(ctx, from, to);
};

const pushJsPart = (ctx: Ctx, from: number, to: number, parts: ExprPart[]): void => {
  const slot = slotOf(ctx, from, to);
  if (slot) parts.push({ kind: 'js', slot });
};

type Expr = { parts: ExprPart[]; next: number };
type Walk = { i: number; segStart: number; depth: number };

const closeExpression = (ctx: Ctx, walk: Walk, parts: ExprPart[]): Expr | undefined => {
  if (walk.depth > 0) {
    walk.depth--;
    walk.i++;
    return undefined;
  }
  pushJsPart(ctx, walk.segStart, walk.i, parts);
  return { parts, next: walk.i + 1 };
};

const stepExpression = (ctx: Ctx, walk: Walk, parts: ExprPart[]): Expr | undefined => {
  const { source } = ctx;
  const skipped = skipNonCode(source, walk.i);
  if (skipped !== walk.i) {
    walk.i = skipped;
    return undefined;
  }
  const c = source[walk.i] ?? '';
  if (c === '{') {
    walk.depth++;
    walk.i++;
    return undefined;
  }
  if (c === '}') return closeExpression(ctx, walk, parts);
  if (c === '<' && isJsxStart(source, walk.i)) {
    pushJsPart(ctx, walk.segStart, walk.i, parts);
    const parsed = parseElement(ctx, walk.i);
    parts.push({ kind: 'element', element: parsed.element });
    walk.i = parsed.next;
    walk.segStart = walk.i;
    return undefined;
  }
  walk.i++;
  return undefined;
};

const parseExpression = (ctx: Ctx, start: number): Expr => {
  const parts: ExprPart[] = [];
  const walk: Walk = { i: start, segStart: start, depth: 0 };
  while (walk.i < ctx.source.length) {
    const done = stepExpression(ctx, walk, parts);
    if (done) return done;
  }
  pushJsPart(ctx, walk.segStart, ctx.source.length, parts);
  return { parts, next: ctx.source.length };
};

const readAttr = (ctx: Ctx, start: number): { attr?: JsxAttr; next: number } => {
  const { source } = ctx;
  const match = /^[\w:$.-]+/.exec(source.slice(start));
  if (!match) return { next: start + 1 };
  const name = match[0];
  let i = skipSpace(source, start + name.length);
  if (source[i] !== '=') return { attr: { name, kind: 'bare', pos: start }, next: i };
  i = skipSpace(source, i + 1);
  const c = source[i] ?? '';
  if (c === "'" || c === '"') {
    const end = skipQuotedText(source, i, c);
    return {
      attr: { name, kind: 'string', text: source.slice(i + 1, Math.max(i + 1, end - 1)), pos: i },
      next: end,
    };
  }
  if (c === '{') {
    const expr = parseExpression(ctx, i + 1);
    const inner = source.slice(i + 1, Math.max(i + 1, expr.next - 1));
    return { attr: { name, kind: 'expr', text: inner, pos: i, parts: expr.parts }, next: expr.next };
  }
  return { attr: { name, kind: 'bare', pos: start }, next: Math.max(i, start + name.length) };
};

const skipQuotedText = (source: string, start: number, quote: string): number => {
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === quote) return i + 1;
    i++;
  }
  return source.length;
};

const attrClose = (source: string, i: number): { selfClosing: boolean; next: number } | undefined => {
  if (source.startsWith('/>', i)) return { selfClosing: true, next: i + 2 };
  if (source[i] === '>') return { selfClosing: false, next: i + 1 };
  return undefined;
};

const attrStep = (ctx: Ctx, i: number): { attr: JsxAttr | undefined; next: number } => {
  if (ctx.source[i] === '{') {
    const { parts, next } = parseExpression(ctx, i + 1);
    return { attr: { name: '...', kind: 'spread', pos: i, parts }, next };
  }
  const read = readAttr(ctx, i);
  return { attr: read.attr, next: read.next > i ? read.next : i + 1 };
};

const parseAttrs = (ctx: Ctx, start: number): { attrs: JsxAttr[]; selfClosing: boolean; next: number } => {
  const { source } = ctx;
  const attrs: JsxAttr[] = [];
  let i = start;
  while (i < source.length) {
    i = skipSpace(source, i);
    const close = attrClose(source, i);
    if (close) return { attrs, ...close };
    const step = attrStep(ctx, i);
    if (step.attr) attrs.push(step.attr);
    i = step.next;
  }
  return { attrs, selfClosing: true, next: source.length };
};

const addText = (source: string, from: number, to: number, element: JsxElement): void => {
  if (to > from) element.children.push({ kind: 'text', text: source.slice(from, to), pos: from });
};

const closeTag = (source: string, start: number): number => {
  const end = source.indexOf('>', start);
  return end < 0 ? source.length : end + 1;
};

const parseChildren = (ctx: Ctx, start: number, element: JsxElement): number => {
  const { source } = ctx;
  let i = start;
  let textStart = start;
  while (i < source.length) {
    if (source.startsWith('</', i)) {
      addText(source, textStart, i, element);
      return closeTag(source, i);
    }
    if (source[i] === '{') {
      addText(source, textStart, i, element);
      const expr = parseExpression(ctx, i + 1);
      const inner = source.slice(i + 1, Math.max(i + 1, expr.next - 1));
      element.children.push({ kind: 'expr', inner, pos: i, parts: expr.parts });
      i = expr.next;
      textStart = i;
      continue;
    }
    if (source[i] === '<' && isTagStart(source, i)) {
      addText(source, textStart, i, element);
      const child = parseElement(ctx, i);
      element.children.push({ kind: 'element', element: child.element });
      i = child.next;
      textStart = i;
      continue;
    }
    i++;
  }
  addText(source, textStart, source.length, element);
  return source.length;
};

const parseElement = (ctx: Ctx, start: number): { element: JsxElement; next: number } => {
  const { source } = ctx;
  if (source.startsWith('<>', start)) {
    const element: JsxElement = { tag: '', attrs: [], children: [], pos: start };
    return { element, next: parseChildren(ctx, start + 2, element) };
  }
  const name = TAG_NAME.exec(source.slice(start));
  if (!name) {
    const element: JsxElement = { tag: '', attrs: [], children: [], pos: start };
    return { element, next: start + 1 };
  }
  const tag = name[1] ?? '';
  const parsed = parseAttrs(ctx, start + name[0].length);
  const element: JsxElement = { tag, attrs: parsed.attrs, children: [], pos: start };
  if (parsed.selfClosing) return { element, next: parsed.next };
  return { element, next: parseChildren(ctx, parsed.next, element) };
};

const parseTop = (ctx: Ctx): JsxElement[] => {
  const { source } = ctx;
  const elements: JsxElement[] = [];
  let i = 0;
  let start = 0;
  while (i < source.length) {
    const skipped = skipNonCode(source, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    if (source[i] === '<' && isJsxStart(source, i)) {
      pushRange(ctx, start, i);
      const parsed = parseElement(ctx, i);
      elements.push(parsed.element);
      i = parsed.next;
      start = i;
      continue;
    }
    i++;
  }
  pushRange(ctx, start, source.length);
  return elements;
};

export const parseTsx = (source: string, jsx = true): ParsedTsx => {
  const ctx: Ctx = { source, ranges: [] };
  if (!jsx) {
    pushRange(ctx, 0, source.length);
    return { elements: [], jsRanges: ctx.ranges };
  }
  const elements = parseTop(ctx);
  return { elements, jsRanges: ctx.ranges };
};
