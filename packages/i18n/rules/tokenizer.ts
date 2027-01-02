import {
  isCommentStart,
  isIdentPart,
  isIdentStart,
  isSpace,
  skipCommentAt,
  skipQuoted,
  skipRegex,
  wordAllowsRegex,
} from './lexical.ts';

export type TokenKind =
  | 'ident'
  | 'number'
  | 'string'
  | 'regex'
  | 'punct'
  | 'templateStart'
  | 'templateText'
  | 'templateExprStart'
  | 'templateExprEnd'
  | 'templateEnd';

export type Token = { kind: TokenKind; value: string; pos: number; end: number };
export type TokenFault = { pos: number; reason: string };

const MULTI = [
  '>>>=',
  '===',
  '!==',
  '**=',
  '<<=',
  '>>=',
  '>>>',
  '&&=',
  '||=',
  '??=',
  '...',
  '=>',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '??',
  '?.',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '**',
  '<<',
  '>>',
  '::',
].sort((a, b) => b.length - a.length);

type Scan = { source: string; offset: number; tokens: Token[] };
type Cursor = { scan: Scan; i: number; prev: Token | undefined; stopAtBrace: boolean; depth: number };

const add = (scan: Scan, kind: TokenKind, value: string, span: [number, number]): Token => {
  const token: Token = { kind, value, pos: scan.offset + span[0], end: scan.offset + span[1] };
  scan.tokens.push(token);
  return token;
};

const regexAllowedToken = (prev: Token | undefined): boolean => {
  if (!prev) return true;
  if (prev.kind === 'ident') return wordAllowsRegex(prev.value);
  if (prev.kind !== 'punct') return false;
  return ![')', ']', '}', '++', '--'].includes(prev.value);
};

const readStringToken = (scan: Scan, start: number): number => {
  const end = skipQuoted(scan.source, start);
  const closed = scan.source[end - 1] === scan.source[start] ? end - 1 : end;
  add(scan, 'string', scan.source.slice(start + 1, closed), [start, end]);
  return end;
};

const readRegexToken = (scan: Scan, start: number): number => {
  const end = skipRegex(scan.source, start);
  add(scan, 'regex', scan.source.slice(start, end), [start, end]);
  return end;
};

const readIdentToken = (scan: Scan, start: number): number => {
  let i = start + 1;
  while (i < scan.source.length && isIdentPart(scan.source[i] ?? '')) i++;
  add(scan, 'ident', scan.source.slice(start, i), [start, i]);
  return i;
};

const NUMBER = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*)/;

const readNumberToken = (scan: Scan, start: number): number => {
  const match = NUMBER.exec(scan.source.slice(start));
  const value = match?.[0] ?? scan.source[start] ?? '';
  const end = start + Math.max(1, value.length);
  add(scan, 'number', value, [start, end]);
  return end;
};

const readPunctToken = (scan: Scan, start: number): number => {
  const op = MULTI.find((candidate) => scan.source.startsWith(candidate, start)) ?? scan.source[start] ?? '';
  const length = Math.max(1, op.length);
  add(scan, 'punct', op, [start, start + length]);
  return start + length;
};

const isQuote = (c: string): boolean => c === "'" || c === '"';

const isNumberStart = (source: string, start: number): boolean =>
  /\d/.test(source[start] ?? '') || (source[start] === '.' && /\d/.test(source[start + 1] ?? ''));

const readSlash = (cursor: Cursor, start: number): number => {
  if (regexAllowedToken(cursor.prev)) return readRegexToken(cursor.scan, start);
  return readPunctToken(cursor.scan, start);
};

const readToken = (cursor: Cursor, start: number): number => {
  const { scan } = cursor;
  const c = scan.source[start] ?? '';
  if (isQuote(c)) return readStringToken(scan, start);
  if (c === '`') return emitTemplate(scan, start);
  if (isIdentStart(c)) return readIdentToken(scan, start);
  if (isNumberStart(scan.source, start)) return readNumberToken(scan, start);
  if (c === '/') return readSlash(cursor, start);
  return readPunctToken(scan, start);
};

const emitTemplateText = (scan: Scan, from: number, to: number): void => {
  if (to > from) add(scan, 'templateText', scan.source.slice(from, to), [from, to]);
};

const emitTemplateClose = (scan: Scan, from: number, at: number): void => {
  emitTemplateText(scan, from, at);
  add(scan, 'templateEnd', '`', [at, at + 1]);
};

const emitTemplateExpr = (scan: Scan, start: number): number => {
  const inner: Cursor = { scan, i: start, prev: undefined, stopAtBrace: true, depth: 0 };
  readTokens(inner);
  const close = Math.min(inner.i, scan.source.length);
  add(scan, 'templateExprEnd', '}', [close, close + 1]);
  return close + 1;
};

function emitTemplate(scan: Scan, start: number): number {
  const { source } = scan;
  add(scan, 'templateStart', '`', [start, start + 1]);
  let i = start + 1;
  let textStart = i;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '`') {
      emitTemplateClose(scan, textStart, i);
      return i + 1;
    }
    if (c === '$' && source[i + 1] === '{') {
      emitTemplateText(scan, textStart, i);
      add(scan, 'templateExprStart', '${', [i, i + 2]);
      i = emitTemplateExpr(scan, i + 2);
      textStart = i;
      continue;
    }
    i++;
  }
  emitTemplateText(scan, textStart, source.length);
  add(scan, 'templateEnd', '`', [source.length, source.length]);
  return source.length;
}

const handleStopBrace = (cursor: Cursor): boolean => {
  const i = cursor.i;
  if (!cursor.stopAtBrace || cursor.scan.source[i] !== '}') return false;
  if (cursor.depth === 0) return true;
  cursor.depth--;
  cursor.prev = add(cursor.scan, 'punct', '}', [i, i + 1]);
  cursor.i = i + 1;
  return false;
};

const trackOpenBrace = (cursor: Cursor): void => {
  if (cursor.stopAtBrace && cursor.scan.source[cursor.i] === '{') cursor.depth++;
};

function readTokens(cursor: Cursor): void {
  const { scan } = cursor;
  const { source } = scan;
  while (cursor.i < source.length) {
    const i = cursor.i;
    if (isSpace(source[i] ?? '')) {
      cursor.i++;
      continue;
    }
    if (isCommentStart(source, i)) {
      cursor.i = skipCommentAt(source, i);
      continue;
    }
    if (handleStopBrace(cursor)) return;
    trackOpenBrace(cursor);
    cursor.i = readToken(cursor, i);
    cursor.prev = scan.tokens.at(-1);
  }
}

export const tokenize = (source: string, offset = 0): Token[] => {
  const scan: Scan = { source, offset, tokens: [] };
  const cursor: Cursor = { scan, i: 0, prev: undefined, stopAtBrace: false, depth: 0 };
  readTokens(cursor);
  return scan.tokens;
};
