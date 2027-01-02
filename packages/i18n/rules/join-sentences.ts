import type { Token } from './tokenizer.ts';

export type TokenFault = { pos: number; reason: string };
type Call = { start: number; end: number };

const SAY = new Set(['t', 'say']);

const isPunct = (token: Token | undefined, value: string): boolean => token?.kind === 'punct' && token.value === value;

const isSayStart = (token: Token | undefined): boolean => token?.kind === 'ident' && SAY.has(token.value);

const matchingForward = (tokens: Token[], open: number): number => {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    if (isPunct(tokens[i], '(')) depth++;
    else if (isPunct(tokens[i], ')')) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return tokens.length;
};

const matchingBackward = (tokens: Token[], close: number, openChar: string, closeChar: string): number => {
  let depth = 0;
  for (let i = close; i >= 0; i--) {
    if (isPunct(tokens[i], closeChar)) depth++;
    else if (isPunct(tokens[i], openChar)) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return 0;
};

const sayCalls = (tokens: Token[]): Call[] => {
  const found: Call[] = [];
  for (let i = 0; i + 1 < tokens.length; i++) {
    if (!isSayStart(tokens[i]) || !isPunct(tokens[i + 1], '(')) continue;
    const end = matchingForward(tokens, i + 1);
    if (end < tokens.length && isPunct(tokens[end], ')')) found.push({ start: i, end });
  }
  return found;
};

export const hasSayCall = (tokens: Token[]): boolean => sayCalls(tokens).length > 0;

const insideAnyCall = (calls: Call[], index: number): boolean =>
  calls.some((call) => index > call.start && index < call.end);

const plusFaults = (tokens: Token[], calls: Call[]): TokenFault[] => {
  const faults: TokenFault[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!isPunct(token, '+') || !token || insideAnyCall(calls, i)) continue;
    const joinsLeft = calls.some((call) => call.end === i - 1);
    const joinsRight = calls.some((call) => call.start === i + 1);
    if (joinsLeft || joinsRight) faults.push({ pos: token.pos, reason: 'joins a sentence with +' });
  }
  return faults;
};

const memberAt = (tokens: Token[], index: number, name: string): boolean =>
  isPunct(tokens[index], '.') &&
  tokens[index + 1]?.kind === 'ident' &&
  tokens[index + 1]?.value === name &&
  isPunct(tokens[index + 2], '(');

const concatFaults = (tokens: Token[], calls: Call[]): TokenFault[] => {
  const faults: TokenFault[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token || !memberAt(tokens, i, 'concat')) continue;
    const joined = calls.some((call) => call.end === i - 1);
    if (joined) faults.push({ pos: token.pos, reason: 'joins a sentence with concat or join' });
  }
  return faults;
};

const receiverStart = (tokens: Token[], dot: number): number => {
  const prev = tokens[dot - 1];
  if (isPunct(prev, ']')) return matchingBackward(tokens, dot - 1, '[', ']');
  if (isPunct(prev, ')')) return matchingBackward(tokens, dot - 1, '(', ')');
  return dot - 1;
};

const receiverHasSay = (tokens: Token[], calls: Call[], dot: number): boolean => {
  const start = receiverStart(tokens, dot);
  return calls.some((call) => call.start >= start && call.end < dot);
};

const badSeparator = (tokens: Token[], open: number): boolean => {
  const first = tokens[open + 1];
  if (isPunct(first, ')')) return true;
  return first?.kind === 'string' && /\S/.test(first.value);
};

const joinReason = (tokens: Token[], calls: Call[], ui: boolean, dot: number): string | undefined => {
  if (receiverHasSay(tokens, calls, dot)) return 'joins a sentence with concat or join';
  if (ui && badSeparator(tokens, dot + 2)) return 'makes a list by hand instead of Intl.ListFormat';
  return undefined;
};

const joinFaults = (tokens: Token[], calls: Call[], ui: boolean): TokenFault[] => {
  const faults: TokenFault[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token || !memberAt(tokens, i, 'join')) continue;
    const reason = joinReason(tokens, calls, ui, i);
    if (reason) faults.push({ pos: token.pos, reason });
  }
  return faults;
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
  return tokens.length;
};

const templateExprEndAt = (tokens: Token[], start: number): number => {
  let depth = 1;
  for (let i = start + 1; i < tokens.length; i++) {
    if (tokens[i]?.kind === 'templateExprStart') depth++;
    else if (tokens[i]?.kind === 'templateExprEnd') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return tokens.length;
};

const interpolationHasOther = (start: number, end: number, calls: Call[]): boolean => {
  const pure = calls.some((call) => call.start === start + 1 && call.end === end - 1);
  return !pure;
};

type TemplateStep = { next: number; other: boolean };

const templateOtherStep = (tokens: Token[], index: number, calls: Call[]): TemplateStep => {
  const token = tokens[index];
  if (token?.kind === 'templateText') return { next: index + 1, other: /\S/.test(token.value) };
  if (token?.kind === 'templateExprStart') {
    const close = templateExprEndAt(tokens, index);
    return { next: close + 1, other: interpolationHasOther(index, close, calls) };
  }
  if (token?.kind === 'templateStart') return { next: templateEndAt(tokens, index) + 1, other: false };
  return { next: index + 1, other: false };
};

const templateHasOther = (tokens: Token[], start: number, end: number, calls: Call[]): boolean => {
  let i = start + 1;
  while (i < end) {
    const step = templateOtherStep(tokens, i, calls);
    if (step.other) return true;
    if (step.next <= i) break;
    i = step.next;
  }
  return false;
};

const templateFaults = (tokens: Token[], calls: Call[]): TokenFault[] => {
  const faults: TokenFault[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token?.kind !== 'templateStart' || insideAnyCall(calls, i)) continue;
    const end = templateEndAt(tokens, i);
    if (end >= tokens.length) continue;
    const hasSay = calls.some((call) => call.start > i && call.end < end);
    if (!hasSay || !templateHasOther(tokens, i, end, calls)) continue;
    faults.push({ pos: token.pos, reason: 'joins a sentence in a template' });
  }
  return faults;
};

export const tokenFaults = (tokens: Token[], ui: boolean): TokenFault[] => {
  const calls = sayCalls(tokens);
  return [
    ...plusFaults(tokens, calls),
    ...concatFaults(tokens, calls),
    ...joinFaults(tokens, calls, ui),
    ...templateFaults(tokens, calls),
  ];
};
