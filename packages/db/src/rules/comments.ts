/** After these words and signs a slash begins a pattern. After any other word it divides. */
const WORDS_BEFORE = 'return throw case delete void typeof instanceof in of new yield await else do default'.split(' ');
const BEFORE_PATTERN = new Set(['', ...WORDS_BEFORE, ...'(,=:[!&|?{;+-*%^~>', '${']);

const TEMPLATE_TEXT = /(?:\\[\s\S]|\$(?!\{)|[^\\$`])+/y;
const TEMPLATE_SIGN = /\$\{|[\s\S]/y;
const WORD = /[\p{L}\p{N}_$]+/uy;
// `://` is an address in the text of a page. And a comment that never closes is no comment.
const COMMENT = /(?<!:)\/\/[^\n]*|\/\*[\s\S]*?\*\//y;
const QUOTED = /'(?:\\[\s\S]|[^'\\\n])*'?|"(?:\\[\s\S]|[^"\\\n])*"?/y;
const PATTERN = /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;

const matchAt = (kind: RegExp, text: string, at: number): string => {
  kind.lastIndex = at;
  return kind.exec(text)?.[0] ?? '';
};

/** Whether a slash after this piece begins a pattern. After `)` and `}` only a parser knows, so the caller says. */
const beginsPattern = (before: string, afterBracket: boolean): boolean => {
  if (before === ')' || before === '}') return afterBracket;
  return BEFORE_PATTERN.has(before);
};

const codePiece = (text: string, at: number, before: string, afterBracket: boolean): string => {
  const pattern = beginsPattern(before, afterBracket) ? matchAt(PATTERN, text, at) : '';
  return pattern || matchAt(QUOTED, text, at) || matchAt(WORD, text, at) || (text[at] ?? '');
};

const templatePiece = (text: string, at: number): string =>
  matchAt(TEMPLATE_TEXT, text, at) || matchAt(TEMPLATE_SIGN, text, at);

type Place = 'code' | 'template';

/** Goes in and out of templates and brackets. The last of `inside` is where the next piece stands. */
const follow = (inside: Place[], piece: string): void => {
  const place = inside.at(-1) ?? 'code';
  if (piece === '`' && place === 'code') inside.push('template');
  else if (piece === '`') inside.pop();
  else if (piece === (place === 'code' ? '{' : '${')) inside.push('code');
  else if (piece === '}' && place === 'code') inside.pop();
};

const blanked = (text: string, afterBracket: boolean): string => {
  const inside: Place[] = [];
  let out = '';
  let before = '';
  const step = (at: number): string => {
    const isCode = inside.at(-1) !== 'template';
    const comment = isCode ? matchAt(COMMENT, text, at) : '';
    if (comment) return comment.replace(/[^\n]/g, ' ');
    const piece = isCode ? codePiece(text, at, before, afterBracket) : templatePiece(text, at);
    follow(inside, piece);
    if (piece.trim()) before = piece;
    return piece;
  };
  while (out.length < text.length) out += step(out.length);
  return out;
};

/**
 * TypeScript with its comments blanked out. Every line keeps its number. Where only a parser could say whether a slash
 * begins a pattern, both readings are made, and only what's a comment in both goes: code is never taken for a comment.
 */
export const withoutComments = (text: string): string => {
  const [one, other] = [blanked(text, true), blanked(text, false)];
  return one === other
    ? one
    : Array.from({ length: text.length }, (_, i) => (one[i] === ' ' ? other[i] : one[i])).join('');
};
