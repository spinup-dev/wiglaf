import { SAY } from './flow.ts';
import { isPunct, matchOf } from './operand.ts';
import { type Token, tokenize } from './tokenizer.ts';

const COMPARE = new Set(['===', '!==', '==', '!=']);

const hasLetter = (text: string): boolean => /\p{L}/u.test(text);
const isSayCall = (tokens: Token[], i: number): boolean =>
  tokens[i]?.kind === 'ident' && SAY.has(tokens[i]?.value ?? '') && isPunct(tokens[i + 1], '(');

const markRange = (from: number, to: number, ignored: Set<number>): void => {
  for (let i = from; i <= to; i++) ignored.add(i);
};

const markCalls = (tokens: Token[]): Set<number> => {
  const ignored = new Set<number>();
  let i = 0;
  while (i < tokens.length) {
    if (!isSayCall(tokens, i)) {
      i++;
      continue;
    }
    const end = matchOf(tokens, i + 1) ?? tokens.length - 1;
    markRange(i, end, ignored);
    i = end + 1;
  }
  return ignored;
};

const markAdjacentText = (tokens: Token[], ignored: Set<number>, index: number): void => {
  const token = tokens[index];
  if (token?.kind === 'string') ignored.add(index);
  if (token?.kind === 'templateStart') markRange(index, matchOf(tokens, index) ?? index, ignored);
  if (token?.kind === 'templateEnd') markRange(matchOf(tokens, index) ?? 0, index, ignored);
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
