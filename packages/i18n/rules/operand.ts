import { wordAllowsRegex } from './lexical.ts';
import type { Token } from './tokenizer.ts';

/** From one token to another, both of them in it. */
export type Span = { start: number; end: number };
export type Member = { name: string; dot: number };

const HEADS = new Set(['if', 'while', 'for', 'switch', 'catch', 'with']);
const UNARY = ['!', '-', '+', '~', '++', '--'];

export const isPunct = (token: Token | undefined, ...values: string[]): boolean =>
  token?.kind === 'punct' && values.includes(token.value);

/** 1 where something opens, -1 where it closes. */
const sideOf = (token: Token | undefined): number => {
  if (token?.kind === 'templateStart' || token?.kind === 'templateExprStart' || isPunct(token, '(', '[', '{')) return 1;
  if (token?.kind === 'templateEnd' || token?.kind === 'templateExprEnd' || isPunct(token, ')', ']', '}')) return -1;
  return 0;
};

/** The other end of what opens or closes at this token. */
export const matchOf = (tokens: Token[], from: number): number | undefined => {
  const step = sideOf(tokens[from]);
  if (step === 0) return undefined;
  let depth = 0;
  for (let i = from; i >= 0 && i < tokens.length; i += step) {
    depth += sideOf(tokens[i]);
    if (depth === 0) return i;
  }
  return undefined;
};

/** The bracket or template this token is in. */
export const openerBefore = (tokens: Token[], index: number): number | undefined => {
  let depth = 0;
  for (let i = index - 1; i >= 0; i--) {
    depth += sideOf(tokens[i]);
    if (depth > 0) return i;
  }
  return undefined;
};

const isKeyword = (word: string): boolean => wordAllowsRegex(word) || HEADS.has(word);

/** Whether a value ends here, so that what follows goes on with it: a call, an index, or a sign between two. */
export const endsValue = (tokens: Token[], index: number): boolean => {
  const token = tokens[index];
  if (token?.kind === 'ident') return !isKeyword(token.value);
  if (isPunct(token, '!')) return endsValue(tokens, index - 1);
  if (token?.kind === 'punct') return sideOf(token) < 0;
  return token !== undefined && ['number', 'string', 'regex', 'templateEnd'].includes(token.kind);
};

/** One step to the left in a value: what this is called on or taken from, as where that ends. Or the first token, if it's that. */
const stepLeft = (tokens: Token[], end: number): { start: number; goesOnAt?: number } => {
  if (isPunct(tokens[end], '!')) return { start: end, goesOnAt: end - 1 };
  const start = (sideOf(tokens[end]) < 0 ? matchOf(tokens, end) : undefined) ?? end;
  const before = isPunct(tokens[start - 1], '?.') ? start - 2 : start - 1;
  if (isPunct(tokens[start], '(', '[') && endsValue(tokens, before)) return { start, goesOnAt: before };
  return start >= 2 && isPunct(tokens[start - 1], '.', '?.') ? { start, goesOnAt: start - 2 } : { start };
};

/** Where the value that ends here begins: its name, and what it was called on. */
export const valueStart = (tokens: Token[], end: number): number => {
  let step = stepLeft(tokens, end);
  while (step.goesOnAt !== undefined && step.goesOnAt >= 0) step = stepLeft(tokens, step.goesOnAt);
  return step.start;
};

const postfixStep = (tokens: Token[], at: number): number | undefined => {
  const token = tokens[at];
  if (isPunct(token, '(', '[')) return matchOf(tokens, at);
  if (isPunct(token, '!')) return at;
  if (isPunct(token, '.', '?.')) return tokens[at + 1]?.kind === 'ident' ? at + 1 : postfixStep(tokens, at + 1);
  if (token?.kind === 'ident' && (token.value === 'as' || token.value === 'satisfies')) return at + 1;
  return undefined;
};

/** Everything that hangs on a value: .trim(), [0], !, as string. */
export const postfixOf = (tokens: Token[], end: number): { end: number; members: Member[] } => {
  const members: Member[] = [];
  let last = end;
  for (let next = postfixStep(tokens, last + 1); next !== undefined; next = postfixStep(tokens, last + 1)) {
    const name = tokens[next];
    if (isPunct(tokens[last + 1], '.', '?.') && name?.kind === 'ident')
      members.push({ name: name.value, dot: last + 1 });
    last = next;
  }
  return { end: last, members };
};

const isPrefix = (token: Token | undefined): boolean =>
  isPunct(token, ...UNARY) || (token?.kind === 'ident' && isKeyword(token.value));

/** Where the value that begins here ends, with the signs before it. */
export const valueEnd = (tokens: Token[], start: number): number => {
  let head = start;
  while (isPrefix(tokens[head])) head++;
  return postfixOf(tokens, matchOf(tokens, head) ?? head).end;
};
