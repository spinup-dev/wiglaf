import { arrivals } from './flow.ts';
import { endsValue, isPunct, valueStart } from './operand.ts';
import type { Token, TokenFault } from './tokenizer.ts';

const DATE_TEXT = new Set([
  ...['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString', 'toLocaleFormat'],
  ...['toDateString', 'toTimeString'],
]);
const CLOCK = /^get(?:UTC)?(?:Hours|Minutes|Seconds|Date|Day|Month|FullYear|Time)$/;
const GLOBAL = new Set(['globalThis', 'window', 'self', 'global']);
const DOLLAR_ALONE = /^\s*\$\s*(?:\d[\d,.]*)?\s*$/;
const DOLLAR_LAST = /(?:^|[^\\])\$\s*$/;
const DOLLAR_BEFORE_PLACE = /\$[^\S\n]*$/;

/** The name after a dot, or the one between brackets: at.getHours and at['getHours']. */
const memberName = (tokens: Token[], i: number): string | undefined => {
  const token = tokens[i];
  const before = tokens[i - 1];
  if (token?.kind === 'ident' && isPunct(before, '.', '?.')) return token.value;
  const indexed = token?.kind === 'string' && isPunct(before, '[') && isPunct(tokens[i + 1], ']');
  return indexed && endsValue(tokens, i - 2) ? token.value : undefined;
};

/** Intl itself, whatever is taken out of it and however. Not a field that only has its name. */
const isIntl = (tokens: Token[], i: number): boolean => {
  const member = memberName(tokens, i);
  if (member !== undefined) return member === 'Intl' && GLOBAL.has(tokens[i - 2]?.value ?? '');
  const field = isPunct(tokens[i - 1], '{', ',') && isPunct(tokens[i + 1], ':');
  return tokens[i]?.kind === 'ident' && tokens[i]?.value === 'Intl' && !field;
};

const isDollarAmount = (tokens: Token[], i: number): boolean => {
  const token = tokens[i];
  const next = tokens[i + 1];
  if (token?.kind === 'templateText')
    return DOLLAR_BEFORE_PLACE.test(token.value) && next?.kind === 'templateExprStart';
  if (token?.kind !== 'string') return false;
  return DOLLAR_ALONE.test(token.value) || (DOLLAR_LAST.test(token.value) && isPunct(next, '+'));
};

/** An hour or a day that gets into a text. In a slot that a person sees, it's enough that it comes out of it. */
const isShownClock = (tokens: Token[], i: number, shown: boolean): boolean => {
  const name = memberName(tokens, i);
  if (name === undefined || !CLOCK.test(name)) return false;
  const end = tokens[i]?.kind === 'string' ? i + 1 : i;
  return arrivals(tokens, { start: valueStart(tokens, end), end }, 'number').some(({ at, sure, besideText }) => {
    if (at === 'plus') return besideText;
    return sure && (at === 'template' || (at === 'end' && shown));
  });
};

const reasonAt = (tokens: Token[], i: number, shown: boolean): string | undefined => {
  if (isIntl(tokens, i)) return 'formats with Intl outside packages/i18n';
  const name = memberName(tokens, i) ?? '';
  if (DATE_TEXT.has(name)) return 'formats a date or hour by hand';
  if (name === 'toFixed') return 'formats a number by hand';
  if (isShownClock(tokens, i, shown)) return 'makes an hour by hand';
  return isDollarAmount(tokens, i) ? 'makes an amount by hand' : undefined;
};

/** Dates, hours, numbers and amounts made into text without packages/i18n. */
export const handMadeFaults = (tokens: Token[], shown: boolean): TokenFault[] =>
  tokens.flatMap((token, i) => {
    const reason = reasonAt(tokens, i, shown);
    return reason === undefined ? [] : [{ pos: token.pos, reason }];
  });
