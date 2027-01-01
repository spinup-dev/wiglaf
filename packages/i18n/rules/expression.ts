export type Token = { type: 'string' | 'template' | 'ident' | 'op' | 'punct'; value: string; pos: number };

const isIdStart = (c: string): boolean => /[A-Za-z_$]/.test(c);
const isIdPart = (c: string): boolean => /[\w$]/.test(c);
const hasLetter = (text: string): boolean => /\p{L}/u.test(text);
const isQuote = (c: string): boolean => c === "'" || c === '"' || c === '`';

const skipComment = (source: string, start: number): number => {
  if (source[start + 1] === '/') {
    const end = source.indexOf('\n', start);
    return end < 0 ? source.length : end;
  }
  const end = source.indexOf('*/', start + 2);
  return end < 0 ? source.length : end + 2;
};

const readString = (source: string, start: number): { token: Token; next: number } => {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === '\\') i += 2;
    else if (source[i] === quote) break;
    else i++;
  }
  const value = source.slice(start + 1, i);
  return { token: { type: 'string', value, pos: start }, next: Math.min(i + 1, source.length) };
};

type DepthStep = { next: number; depth: number; done: boolean };

const templateExprStep = (source: string, i: number, depth: number): DepthStep => {
  const c = source[i] ?? '';
  if (isQuote(c)) return { next: readString(source, i).next, depth, done: false };
  if (c === '{') return { next: i + 1, depth: depth + 1, done: false };
  if (c !== '}') return { next: i + 1, depth, done: false };
  const nextDepth = depth - 1;
  return { next: i + 1, depth: nextDepth, done: nextDepth === 0 };
};

const skipTemplateExpr = (source: string, start: number): number => {
  let depth = 0;
  let i = start;
  while (i < source.length) {
    const step = templateExprStep(source, i, depth);
    if (step.done) return step.next;
    depth = step.depth;
    i = step.next;
  }
  return source.length;
};

type TextStep = { next: number; text: string };

const templateTextStep = (source: string, i: number, text: string): TextStep => {
  const c = source[i] ?? '';
  if (c === '\\') return { next: i + 2, text: text + (source[i + 1] ?? '') };
  if (c === '$' && source[i + 1] === '{') return { next: skipTemplateExpr(source, i + 1), text };
  return { next: i + 1, text: text + c };
};

const readTemplate = (source: string, start: number): { token: Token; next: number } => {
  let i = start + 1;
  let text = '';
  while (i < source.length) {
    if (source[i] === '`') return { token: { type: 'template', value: text, pos: start }, next: i + 1 };
    const step = templateTextStep(source, i, text);
    text = step.text;
    i = step.next;
  }
  return { token: { type: 'template', value: text, pos: start }, next: source.length };
};

const MULTI = ['===', '!==', '==', '!=', '&&', '||', '=>', '<=', '>='];

const readIdent = (source: string, start: number): { token: Token; next: number } => {
  let j = start + 1;
  while (j < source.length && isIdPart(source[j] ?? '')) j++;
  return { token: { type: 'ident', value: source.slice(start, j), pos: start }, next: j };
};

const readSymbol = (source: string, start: number, c: string): { token: Token; next: number } => {
  const multi = MULTI.find((op) => source.startsWith(op, start));
  if (multi) return { token: { type: 'op', value: multi, pos: start }, next: start + multi.length };
  const type = c === '(' || c === ')' ? 'punct' : 'op';
  return { token: { type, value: c, pos: start }, next: start + 1 };
};

const readOne = (source: string, start: number, c: string): { token: Token; next: number } => {
  if (c === "'" || c === '"') return readString(source, start);
  if (c === '`') return readTemplate(source, start);
  if (isIdStart(c)) return readIdent(source, start);
  return readSymbol(source, start, c);
};

export const tokensOf = (source: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (/\s/.test(c)) {
      i++;
    } else if (c === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) {
      i = skipComment(source, i);
    } else {
      const read = readOne(source, i, c);
      tokens.push(read.token);
      i = read.next;
    }
  }
  return tokens;
};

const matchingParen = (tokens: Token[], open: number): number => {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    if (tokens[i]?.value === '(') depth++;
    if (tokens[i]?.value === ')') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return tokens.length;
};

const isSayCall = (tokens: Token[], i: number): boolean =>
  tokens[i]?.type === 'ident' &&
  (tokens[i]?.value === 't' || tokens[i]?.value === 'say') &&
  tokens[i + 1]?.value === '(';

const markCalls = (tokens: Token[]): Set<number> => {
  const ignored = new Set<number>();
  let i = 0;
  while (i < tokens.length) {
    if (!isSayCall(tokens, i)) {
      i++;
      continue;
    }
    const end = matchingParen(tokens, i + 1);
    for (let j = i; j < end; j++) ignored.add(j);
    i = end;
  }
  return ignored;
};

const COMPARE = new Set(['===', '!==', '==', '!=']);

const isTextToken = (token: Token | undefined): boolean => token?.type === 'string' || token?.type === 'template';

const markComparisons = (tokens: Token[], ignored: Set<number>): void => {
  for (let j = 0; j < tokens.length; j++) {
    if (tokens[j]?.type !== 'op' || !COMPARE.has(tokens[j]?.value ?? '')) continue;
    if (isTextToken(tokens[j + 1])) ignored.add(j + 1);
    if (isTextToken(tokens[j - 1])) ignored.add(j - 1);
  }
};

export const shownStringPositions = (source: string): number[] => {
  const tokens = tokensOf(source);
  const ignored = markCalls(tokens);
  markComparisons(tokens, ignored);
  const positions: number[] = [];
  for (let j = 0; j < tokens.length; j++) {
    const token = tokens[j] ?? { type: 'punct', value: '', pos: 0 };
    if (!ignored.has(j) && isTextToken(token) && hasLetter(token.value)) positions.push(token.pos);
  }
  return positions;
};
