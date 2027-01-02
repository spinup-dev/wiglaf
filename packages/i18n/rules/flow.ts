import {
  endsValue,
  isPunct,
  type Member,
  matchOf,
  openerBefore,
  postfixOf,
  type Span,
  valueEnd,
  valueStart,
} from './operand.ts';
import type { Token } from './tokenizer.ts';

/** What a value is on its way: words, or a number that arithmetic leaves a number. */
export type Carries = 'words' | 'number';

/** Where a value gets to. It's sure when nothing on the way may have made something else of it. */
export type Arrival = {
  at: 'plus' | 'concat' | 'template' | 'end';
  pos: number;
  sure: boolean;
  besideText: boolean;
};
type Walk = { tokens: Token[]; carries: Carries; out: Arrival[] };
type Place = Span & { sure: boolean };

const SIGNS = ['+', '-', '*', '/', '%', '**', '|', '&', '<<', '>>', '>>>'];
const BRANCH_BEFORE = ['?', ':', '||', '??', '&&', ','];
const BRANCH_AFTER = [':', '||', '??', ',', ')', ']', '}'];
const ENDS_EXPRESSION = [';', '=', '=>', '+='];
const UNIT = /^(?:px|r?em|%|ch|m?s|deg|v[wh])$/;
const NOT_WORDS = new Set([
  ...['length', 'size', 'indexOf', 'lastIndexOf', 'search', 'charCodeAt', 'codePointAt', 'localeCompare'],
  ...['includes', 'startsWith', 'endsWith', 'test', 'has', 'get', 'push'],
]);
const NUMBER_CALL = /^(?:Number|parseInt|parseFloat|Boolean|Math)$/;
const TEXT_CALL = /^(?:String$|pad|two)/i;
/** What gives a sentence. */
export const SAY = new Set(['t', 'say']);

const isText = (token: Token | undefined): boolean =>
  token?.kind === 'templateStart' ||
  token?.kind === 'templateEnd' ||
  (token?.kind === 'string' && !UNIT.test(token.value.trim()));

const arrive = (walk: Walk, at: Arrival['at'], index: number, sure: boolean): void => {
  const { tokens, out } = walk;
  const besideText = isText(tokens[index - 1]) || isText(tokens[index + 1]);
  out.push({ at, pos: tokens[index]?.pos ?? 0, sure, besideText });
};

const stillThere = (members: Member[]): boolean => !members.some((member) => NOT_WORDS.has(member.name));

const withPostfix = (walk: Walk, place: Place): Place | undefined => {
  const { end, members } = postfixOf(walk.tokens, place.end);
  const glue = members.findIndex((member) => member.name === 'concat');
  const dot = members[glue]?.dot;
  if (dot !== undefined && stillThere(members.slice(0, glue))) arrive(walk, 'concat', dot, place.sure);
  return stillThere(members) ? { ...place, end } : undefined;
};

const withPrefix = (tokens: Token[], place: Place): Place => {
  let { start } = place;
  while (tokens[start - 1]?.kind === 'ident' && /^(?:await|new)$/.test(tokens[start - 1]?.value ?? '')) start--;
  return { ...place, start };
};

/** Takes in what stands beside the value with a sign between them, until nothing does. */
const withNeighbours = (walk: Walk, from: Place): Place => {
  const { tokens } = walk;
  let { start, end } = from;
  while (isPunct(tokens[end + 1], ...SIGNS)) {
    if (isPunct(tokens[end + 1], '+')) arrive(walk, 'plus', end + 1, from.sure);
    end = valueEnd(tokens, end + 2);
  }
  while (isPunct(tokens[start - 1], ...SIGNS)) {
    const between = endsValue(tokens, start - 2);
    if (between && isPunct(tokens[start - 1], '+')) arrive(walk, 'plus', start - 1, from.sure);
    start = between ? valueStart(tokens, start - 2) : start - 1;
  }
  if (isPunct(tokens[start - 1], '+=')) arrive(walk, 'plus', start - 1, from.sure);
  return { ...from, start, end };
};

const handsOn = (tokens: Token[], { start, end }: Span): boolean => {
  const before = tokens[start - 1];
  const after = tokens[end + 1];
  return (
    (before === undefined || isPunct(before, '(', ...BRANCH_BEFORE) || before.kind === 'templateExprStart') &&
    (after === undefined || isPunct(after, ...BRANCH_AFTER) || after.kind === 'templateExprEnd')
  );
};

/** Whether only the branches of a choice stand between here and the start of what this is in. */
const choiceFrom = (tokens: Token[], from: number, start: number): boolean => {
  for (let i = start - 1; i > from; i--) {
    if (isPunct(tokens[i], ...ENDS_EXPRESSION)) return false;
    if (isPunct(tokens[i], ')', ']', '}') || tokens[i]?.kind === 'templateEnd') i = matchOf(tokens, i) ?? from;
  }
  return true;
};

const calledName = (tokens: Token[], open: number): number => (isPunct(tokens[open - 1], '?.') ? open - 2 : open - 1);

const throughCall = (walk: Walk, group: Span, name: number, sure: boolean): Place | undefined => {
  const { tokens, carries } = walk;
  const start = valueStart(tokens, name);
  const called = tokens[name]?.value ?? '';
  if (SAY.has(called) || NOT_WORDS.has(called)) return undefined;
  if (called === 'concat') arrive(walk, 'concat', name, sure);
  const counts = NUMBER_CALL.test(tokens[start]?.value ?? '');
  if (counts && carries === 'words') return undefined;
  return { start, end: group.end, sure: sure && (counts || TEXT_CALL.test(called)) };
};

/** Out of the brackets, the call or the template that the value is in. */
const outOf = (walk: Walk, place: Place): Place | undefined => {
  const { tokens } = walk;
  if (!handsOn(tokens, place)) return undefined;
  const open = openerBefore(tokens, place.start);
  if (!choiceFrom(tokens, open ?? -1, place.start)) return undefined;
  if (open === undefined) {
    arrive(walk, 'end', place.start, place.sure);
    return undefined;
  }
  if (tokens[open]?.kind === 'templateExprStart') {
    arrive(walk, 'template', open, place.sure);
    const start = openerBefore(tokens, open) ?? open;
    return { ...place, start, end: matchOf(tokens, start) ?? tokens.length };
  }
  const end = matchOf(tokens, open);
  if (!isPunct(tokens[open], '(') || end === undefined) return undefined;
  const name = calledName(tokens, open);
  return endsValue(tokens, name)
    ? throughCall(walk, { start: open, end }, name, place.sure)
    : { ...place, start: open, end };
};

/** Follows a value outward through brackets, calls and choices, and says each place where it becomes part of a text. */
export const arrivals = (tokens: Token[], from: Span, carries: Carries): Arrival[] => {
  const walk: Walk = { tokens, carries, out: [] };
  let place: Place | undefined = { ...from, sure: true };
  while (place !== undefined) {
    const whole = withPostfix(walk, place);
    place = whole && outOf(walk, withNeighbours(walk, withPrefix(tokens, whole)));
  }
  return walk.out;
};
