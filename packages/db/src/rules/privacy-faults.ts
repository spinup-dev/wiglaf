import { has, isSymbol, splitAt, type Token, tokensOf, wordsAt } from './sql.ts';
import type { Files } from './types.ts';

const CLOSED = 'private_no_train';

type Tokens = readonly Token[];

// Anywhere in the name: upload_privacy says how private something is just as privacy_tier does.
const isPrivacy = (token: Token | undefined): token is Token =>
  (token?.kind === 'word' || token?.kind === 'name') && /privacy/i.test(token.value);

const startsClosed = (tokens: Tokens): boolean => {
  const at = tokens.findIndex((_, i) => wordsAt(tokens, i, 'default'));
  const value = tokens.slice(at + 1).find((token) => !isSymbol(token, '('));
  return at !== -1 && value?.kind === 'text' && value.value === CLOSED;
};

const newColumn = (tokens: Tokens): Token | null => {
  const [name, ...rest] = tokens;
  if (!isPrivacy(name)) return null;
  return has(rest, 'not', 'null') && startsClosed(rest) ? null : name;
};

const columnsOfTable = (statement: Tokens): readonly Tokens[] => {
  const open = statement.findIndex((token) => isSymbol(token, '('));
  const close = statement.findLastIndex((token) => isSymbol(token, ')'));
  return open === -1 ? [] : splitAt(statement.slice(open + 1, close), ',');
};

const afterOptional = (tokens: Tokens, at: number, ...words: readonly string[]): number =>
  wordsAt(tokens, at, ...words) ? at + words.length : at;

/** ALTER COLUMN privacy SET DEFAULT 'public', DROP DEFAULT or DROP NOT NULL opens what the table had closed. */
const opensColumn = (action: Tokens): Token | null => {
  const at = afterOptional(action, 1, 'column');
  const name = action[at];
  if (!isPrivacy(name)) return null;
  const change = action.slice(at + 1);
  if (wordsAt(change, 0, 'drop', 'default') || wordsAt(change, 0, 'drop', 'not', 'null')) return name;
  return wordsAt(change, 0, 'set', 'default') && !startsClosed(change) ? name : null;
};

const faultOfAction = (action: Tokens): Token | null => {
  if (wordsAt(action, 0, 'alter')) return opensColumn(action);
  if (!wordsAt(action, 0, 'add')) return null;
  return newColumn(action.slice(afterOptional(action, afterOptional(action, 1, 'column'), 'if', 'not', 'exists')));
};

const actionsOfAlter = (statement: Tokens): readonly Tokens[] => {
  const first = statement.findIndex((_, i) => i > 2 && ['add', 'alter'].some((word) => wordsAt(statement, i, word)));
  return first === -1 ? [] : splitAt(statement.slice(first), ',');
};

const faultsOf = (statement: Tokens): readonly (Token | null)[] => {
  if (wordsAt(statement, 0, 'alter', 'table')) return actionsOfAlter(statement).map(faultOfAction);
  const table = statement.findIndex((_, i) => wordsAt(statement, i, 'table'));
  const makesTable = wordsAt(statement, 0, 'create') && table !== -1 && table <= 2;
  return makesTable ? columnsOfTable(statement).map(newColumn) : [];
};

/** DAT-12: every privacy column is NOT NULL and starts at private_no_train. One line for each fault, "path:line what's wrong". */
export const privacyFaults = (files: Files): string[] =>
  Object.entries(files)
    .filter(([file]) => file.endsWith('.sql'))
    .flatMap(([file, text]) =>
      splitAt(tokensOf(text), ';')
        .flatMap(faultsOf)
        .filter((column) => column !== null)
        .map(({ line, value }) => `${file}:${line} ${value} has to be NOT NULL DEFAULT '${CLOSED}'`),
    );
