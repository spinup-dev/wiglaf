export type JsxAttr = { name: string; kind: 'string' | 'expr' | 'bare'; text?: string; pos: number };
export type JsxChild =
  | { kind: 'text'; text: string; pos: number }
  | { kind: 'expr'; inner: string; pos: number }
  | { kind: 'element'; element: JsxElement };
export type JsxElement = { tag: string; attrs: JsxAttr[]; children: JsxChild[]; pos: number };

const isQuote = (c: string): boolean => c === "'" || c === '"' || c === '`';

export const skipQuoted = (source: string, start: number): number => {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === '\\') i += 2;
    else if (source[i] === quote) return i + 1;
    else i++;
  }
  return source.length;
};

const skipComment = (source: string, start: number): number => {
  if (source[start + 1] === '/') {
    const end = source.indexOf('\n', start);
    return end < 0 ? source.length : end;
  }
  const end = source.indexOf('*/', start + 2);
  return end < 0 ? source.length : end + 2;
};

type Step = { next: number; depth: number; done: boolean };

const balancedStep = (source: string, i: number, depth: number): Step => {
  const c = source[i] ?? '';
  if (isQuote(c)) return { next: skipQuoted(source, i), depth, done: false };
  if (c === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) {
    return { next: skipComment(source, i), depth, done: false };
  }
  const nextDepth = c === '{' ? depth + 1 : c === '}' ? depth - 1 : depth;
  return { next: i + 1, depth: nextDepth, done: c === '}' && nextDepth === 0 };
};

export const skipBalanced = (source: string, start: number): number => {
  let depth = 0;
  let i = start;
  while (i < source.length) {
    const step = balancedStep(source, i, depth);
    if (step.done) return step.next;
    depth = step.depth;
    i = step.next;
  }
  return source.length;
};

const skipSpace = (source: string, start: number): number => {
  let i = start;
  while (/\s/.test(source[i] ?? '')) i++;
  return i;
};

const readAttr = (source: string, start: number): { attr?: JsxAttr; next: number } => {
  const match = /^[\w:$.-]+/.exec(source.slice(start));
  if (!match) return { next: start + 1 };
  const name = match[0];
  let i = skipSpace(source, start + name.length);
  if (source[i] !== '=') return { attr: { name, kind: 'bare', pos: start }, next: i };
  i = skipSpace(source, i + 1);
  const c = source[i] ?? '';
  if (isQuote(c) && c !== '`') {
    const end = skipQuoted(source, i);
    return { attr: { name, kind: 'string', text: source.slice(i + 1, end - 1), pos: i }, next: end };
  }
  if (c === '{') {
    const end = skipBalanced(source, i);
    return { attr: { name, kind: 'expr', text: source.slice(i + 1, end - 1), pos: i }, next: end };
  }
  return { attr: { name, kind: 'bare', pos: start }, next: i };
};

const attrStep = (source: string, start: number, attrs: JsxAttr[]): number => {
  if (source[start] === '{') return skipBalanced(source, start);
  const read = readAttr(source, start);
  if (read.attr) attrs.push(read.attr);
  return read.next;
};

type Attrs = { attrs: JsxAttr[]; selfClosing: boolean; next: number };

const parseAttrs = (source: string, start: number): Attrs => {
  const attrs: JsxAttr[] = [];
  let i = start;
  while (i < source.length) {
    i = skipSpace(source, i);
    if (source[i] === '/' && source[i + 1] === '>') return { attrs, selfClosing: true, next: i + 2 };
    if (source[i] === '>') return { attrs, selfClosing: false, next: i + 1 };
    i = attrStep(source, i, attrs);
  }
  return { attrs, selfClosing: true, next: source.length };
};

const openStart = /^<(?:>|[A-Za-z][\w.$:-]*(?=[\s/>]))/;

const tagFrom = (source: string, start: number): { tag: string; attrsStart: number } => {
  const nameMatch = /^<\s*([A-Za-z][\w.$:-]*)?/.exec(source.slice(start));
  return { tag: nameMatch?.[1] ?? '', attrsStart: start + (nameMatch?.[0].length ?? 1) };
};

const addTextBetween = (source: string, from: number, to: number, element: JsxElement): void => {
  if (to > from) element.children.push({ kind: 'text', text: source.slice(from, to), pos: from });
};

const closeTag = (source: string, start: number): number => {
  const end = source.indexOf('>', start);
  return end < 0 ? source.length : end + 1;
};

const parseChildren = (source: string, start: number, element: JsxElement): number => {
  let i = start;
  let textStart = start;
  while (i < source.length) {
    if (source.startsWith('</', i)) {
      addTextBetween(source, textStart, i, element);
      return closeTag(source, i);
    }
    if (source[i] === '{') {
      addTextBetween(source, textStart, i, element);
      const end = skipBalanced(source, i);
      element.children.push({ kind: 'expr', inner: source.slice(i + 1, end - 1), pos: i });
      i = end;
      textStart = i;
      continue;
    }
    if (source[i] === '<' && openStart.test(source.slice(i))) {
      addTextBetween(source, textStart, i, element);
      const child = parseElement(source, i);
      element.children.push({ kind: 'element', element: child.element });
      i = child.next;
      textStart = i;
      continue;
    }
    i++;
  }
  addTextBetween(source, textStart, source.length, element);
  return source.length;
};

const parseElement = (source: string, start: number): { element: JsxElement; next: number } => {
  const { tag, attrsStart } = tagFrom(source, start);
  const parsed = parseAttrs(source, attrsStart);
  const element: JsxElement = { tag, attrs: parsed.attrs, children: [], pos: start };
  if (parsed.selfClosing) return { element, next: parsed.next };
  return { element, next: parseChildren(source, parsed.next, element) };
};

const isJsxStart = (source: string, i: number): boolean => {
  if (source[i] !== '<') return false;
  if (/[\w$]/.test(source[i - 1] ?? '')) return false;
  if (source.startsWith('</', i)) return false;
  return openStart.test(source.slice(i));
};

export const jsxElements = (source: string): JsxElement[] => {
  const found: JsxElement[] = [];
  let i = 0;
  while (i < source.length) {
    if (isJsxStart(source, i)) {
      const parsed = parseElement(source, i);
      found.push(parsed.element);
      i = parsed.next;
    } else if (source.startsWith('</', i)) {
      i = closeTag(source, i);
    } else {
      i++;
    }
  }
  return found;
};
