import { SAY } from './flow.ts';
import { isPunct, matchOf, openerBefore } from './operand.ts';
import { type Token, tokenize } from './tokenizer.ts';
import { type ExprPart, VISIBLE_PROPS } from './tsx.ts';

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

const shownStrings = (tokens: Token[]): number[] => {
  const ignored = markCalls(tokens);
  markComparisons(tokens, ignored);
  return tokens.flatMap((token, j) => {
    const text = token.kind === 'string' || token.kind === 'templateText';
    return text && !ignored.has(j) && hasLetter(token.value) ? [j] : [];
  });
};

const positionsOf = (tokens: Token[], indexes: number[]): number[] => indexes.map((j) => tokens[j]?.pos ?? 0);

export const shownStringPositions = (source: string): number[] => {
  const tokens = tokenize(source);
  return positionsOf(tokens, shownStrings(tokens));
};

/** The code of a spread in one piece, with room where its elements were. */
const codeOf = (parts: readonly ExprPart[]): { text: string; pos: number } => {
  const slots = parts.flatMap((part) => (part.kind === 'js' ? [part.slot] : []));
  const pos = slots[0]?.pos ?? 0;
  return { text: slots.reduce((text, slot) => text.padEnd(slot.pos - pos) + slot.text, ''), pos };
};

/** The name of a field, where this is the colon after it. Both { label: and { ['label']: count. */
const fieldBefore = (tokens: Token[], colon: number): { name: string; at: number } | undefined => {
  const indexed = isPunct(tokens[colon - 1], ']') && isPunct(tokens[colon - 3], '[');
  const key = tokens[indexed ? colon - 2 : colon - 1];
  const at = indexed ? colon - 3 : colon - 1;
  if (!isPunct(tokens[at - 1], '{', ',') || (key?.kind !== 'ident' && key?.kind !== 'string')) return undefined;
  return { name: key.value, at };
};

const bracesAround = (tokens: Token[], index: number): number => {
  const open = openerBefore(tokens, index);
  if (open === undefined) return 0;
  return bracesAround(tokens, open) + (isPunct(tokens[open], '{') ? 1 : 0);
};

/** The last token of a field's value. */
const fieldEnd = (tokens: Token[], colon: number): number => {
  let i = colon + 1;
  while (i < tokens.length && !isPunct(tokens[i], ',', '}')) i = (matchOf(tokens, i) ?? i) + 1;
  return i - 1;
};

/** The words in the props of a spread that a person sees: {...{ label: 'Send' }}. */
export const spreadStringPositions = (parts: readonly ExprPart[]): number[] => {
  const { text, pos } = codeOf(parts);
  const tokens = tokenize(text, pos);
  const spans = tokens.flatMap((token, colon) => {
    const field = isPunct(token, ':') ? fieldBefore(tokens, colon) : undefined;
    if (field === undefined || !VISIBLE_PROPS.has(field.name) || bracesAround(tokens, field.at) !== 1) return [];
    return [{ start: colon + 1, end: fieldEnd(tokens, colon) }];
  });
  const shown = shownStrings(tokens).filter((j) => spans.some(({ start, end }) => j >= start && j <= end));
  return positionsOf(tokens, shown);
};
