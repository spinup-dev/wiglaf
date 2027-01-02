import { tokenizeSql } from './sql-tokenizer.ts';
import type { Files, Token } from './types.ts';

const SQL = /\.sql$/i;
const TABLE_CONSTRAINT = new Set(['constraint', 'primary', 'foreign', 'unique', 'check', 'exclude', 'like']);

const isWord = (token: Token | undefined, word: string): boolean =>
  token?.kind === 'word' && token.value.toLowerCase() === word;

const isSymbol = (token: Token | undefined, symbol: string): boolean =>
  token?.kind === 'symbol' && token.value === symbol;

const isPrivacyName = (token: Token): boolean => {
  if (token.kind !== 'word' && token.kind !== 'ident') return false;
  const name = token.value.toLowerCase();
  return name === 'privacy' || name.startsWith('privacy_');
};

const topLevelTokens = (tokens: Token[]): Token[] => {
  const out: Token[] = [];
  let depth = 0;
  for (const token of tokens) {
    if (isSymbol(token, '(')) depth += 1;
    else if (isSymbol(token, ')')) depth = Math.max(0, depth - 1);
    else if (depth === 0) out.push(token);
  }
  return out;
};

const hasNotNull = (tokens: Token[]): boolean =>
  tokens.some((token, i) => isWord(token, 'not') && isWord(tokens[i + 1], 'null'));

const defaultAfter = (tokens: Token[], index: number): Token | undefined => {
  let i = index;
  while (isSymbol(tokens[i], '(')) i += 1;
  return tokens[i];
};

const hasPrivateDefault = (tokens: Token[]): boolean => {
  const at = tokens.findIndex((token) => isWord(token, 'default'));
  if (at === -1) return false;
  const value = defaultAfter(tokens, at + 1);
  return value?.kind === 'string' && value.value === 'private_no_train';
};

const validPrivacyColumn = (tokens: Token[]): boolean => {
  const top = topLevelTokens(tokens);
  return hasNotNull(top) && hasPrivateDefault(top);
};

const depthDelta = (token: Token): number => {
  if (token.kind !== 'symbol') return 0;
  if (token.value === '(' || token.value === '[') return 1;
  if (token.value === ')' || token.value === ']') return -1;
  return 0;
};

const splitTopLevel = (tokens: Token[], separator: string): Token[][] => {
  const parts: Token[][] = [];
  let current: Token[] = [];
  let depth = 0;
  for (const token of tokens) {
    if (isSymbol(token, separator) && depth === 0) {
      parts.push(current);
      current = [];
      continue;
    }
    depth = Math.max(0, depth + depthDelta(token));
    current.push(token);
  }
  if (current.length) parts.push(current);
  return parts;
};

const checkColumn = (file: string, tokens: Token[], faults: string[]): void => {
  const first = tokens[0];
  if (!first || !isPrivacyName(first) || validPrivacyColumn(tokens.slice(1))) return;
  faults.push(`${file}:${first.line} privacy column ${first.value} must be NOT NULL and default to 'private_no_train'`);
};

const openAfterTable = (statement: Token[], start: number): number => {
  for (let i = start; i < statement.length; i += 1) if (isSymbol(statement[i], '(')) return i;
  return -1;
};

const matchingParen = (tokens: Token[], open: number): number => {
  let depth = 0;
  for (let i = open; i < tokens.length; i += 1) {
    if (isSymbol(tokens[i], '(')) depth += 1;
    else if (isSymbol(tokens[i], ')')) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return tokens.length - 1;
};

const checkCreateTable = (file: string, statement: Token[], faults: string[]): void => {
  const tableAt = statement.findIndex((token) => isWord(token, 'table'));
  if (tableAt < 0) return;
  const open = openAfterTable(statement, tableAt + 1);
  if (open < 0) return;
  const close = matchingParen(statement, open);
  for (const item of splitTopLevel(statement.slice(open + 1, close), ',')) {
    const first = item[0];
    if (first?.kind === 'word' && TABLE_CONSTRAINT.has(first.value.toLowerCase())) continue;
    checkColumn(file, item, faults);
  }
};

const addColumnTokens = (action: Token[]): Token[] | null => {
  if (!isWord(action[0], 'add')) return null;
  let i = 1;
  if (isWord(action[i], 'column')) i += 1;
  if (isWord(action[i], 'if') && isWord(action[i + 1], 'not') && isWord(action[i + 2], 'exists')) i += 3;
  const first = action[i];
  if (!first) return null;
  if (first.kind === 'word' && TABLE_CONSTRAINT.has(first.value.toLowerCase())) return null;
  return action.slice(i);
};

const alterTableStart = (statement: Token[]): number => {
  let at = 2;
  if (isWord(statement[at], 'if') && isWord(statement[at + 1], 'exists')) at += 2;
  if (isWord(statement[at], 'only')) at += 1;
  at += 1;
  if (isSymbol(statement[at], '.')) at += 2;
  return at;
};

const checkAlterTable = (file: string, statement: Token[], faults: string[]): void => {
  for (const action of splitTopLevel(statement.slice(alterTableStart(statement)), ',')) {
    const column = addColumnTokens(action);
    if (column) checkColumn(file, column, faults);
  }
};

const isCreateTable = (statement: Token[]): boolean => {
  if (!isWord(statement[0], 'create')) return false;
  let i = 1;
  while (isWord(statement[i], 'temp') || isWord(statement[i], 'temporary') || isWord(statement[i], 'unlogged')) i += 1;
  return isWord(statement[i], 'table');
};

const statementFaults = (file: string, statement: Token[], faults: string[]): void => {
  if (isCreateTable(statement)) checkCreateTable(file, statement, faults);
  else if (isWord(statement[0], 'alter') && isWord(statement[1], 'table')) {
    checkAlterTable(file, statement, faults);
  }
};

export const privacyFaults = (files: Files): string[] => {
  const faults: string[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (!SQL.test(file)) continue;
    for (const statement of splitTopLevel(tokenizeSql(text), ';')) statementFaults(file, statement, faults);
  }
  return faults;
};
