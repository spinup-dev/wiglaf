import { type Token, tokenize } from './tokenizer.ts';

const COMPARE = new Set(['===', '!==', '==', '!=']);

const hasLetter = (text: string): boolean => /\p{L}/u.test(text);
const isPunct = (token: Token | undefined, value: string): boolean => token?.kind === 'punct' && token.value === value;

const matchingParen = (tokens: Token[], open: number): number => {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    if (isPunct(tokens[i], '(')) depth++;
    else if (isPunct(tokens[i], ')')) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return tokens.length;
};

const isSayCall = (tokens: Token[], i: number): boolean =>
  tokens[i]?.kind === 'ident' &&
  (tokens[i]?.value === 't' || tokens[i]?.value === 'say') &&
  isPunct(tokens[i + 1], '(');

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

const templateEndAt = (tokens: Token[], start: number): number => {
  let depth = 0;
  for (let i = start; i < tokens.length; i++) {
    if (tokens[i]?.kind === 'templateStart') depth++;
    else if (tokens[i]?.kind === 'templateEnd') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return tokens.length - 1;
};

const templateStartBefore = (tokens: Token[], end: number): number => {
  let depth = 0;
  for (let i = end; i >= 0; i--) {
    if (tokens[i]?.kind === 'templateEnd') depth++;
    else if (tokens[i]?.kind === 'templateStart') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return 0;
};

const markRange = (from: number, to: number, ignored: Set<number>): void => {
  for (let i = from; i <= to; i++) ignored.add(i);
};

const markAdjacentText = (tokens: Token[], ignored: Set<number>, index: number): void => {
  const token = tokens[index];
  if (token?.kind === 'string') ignored.add(index);
  if (token?.kind === 'templateStart') markRange(index, templateEndAt(tokens, index), ignored);
  if (token?.kind === 'templateEnd') markRange(templateStartBefore(tokens, index), index, ignored);
};

const markComparisons = (tokens: Token[], ignored: Set<number>): void => {
  for (let j = 0; j < tokens.length; j++) {
    const token = tokens[j];
    if (token?.kind !== 'punct' || !COMPARE.has(token.value)) continue;
    markAdjacentText(tokens, ignored, j + 1);
    markAdjacentText(tokens, ignored, j - 1);
  }
};

export const shownStringPositions = (source: string): number[] => {
  const tokens = tokenize(source);
  const ignored = markCalls(tokens);
  markComparisons(tokens, ignored);
  const positions: number[] = [];
  for (let j = 0; j < tokens.length; j++) {
    const token = tokens[j];
    if (!token || ignored.has(j)) continue;
    if (token.kind !== 'string' && token.kind !== 'templateText') continue;
    if (hasLetter(token.value)) positions.push(token.pos);
  }
  return positions;
};
