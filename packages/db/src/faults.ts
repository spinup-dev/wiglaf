import { DrizzleQueryError } from 'drizzle-orm';
import pg from 'pg';

const GONE = '…';
const LONGEST = 2_000;

// Comments, names in quotes, then every way to write a value into SQL: E'..', '..', $tag$..$tag$ and a number that isn't $1.
const PIECES =
  /--[^\n]*|\/\*[\s\S]*?\*\/|(?<name>"(?:""|[^"])*")|\b[eE]'(?:\\[\s\S]|''|[^'\\])*'?|'(?:''|[^'])*'?|(?<!\w)\$(?<tag>(?:[A-Za-z_]\w*)?)\$[\s\S]*?(?:\$\k<tag>\$|$)|(?<![\w$.])\d[\w.]*/g;

/** A statement as it was written, without what was written into it. `$1` and the names stay. */
const withoutLiterals = (statement: string): string =>
  statement.replace(PIECES, (piece, name: string | undefined) => {
    if (name !== undefined) return name;
    return piece.startsWith('--') || piece.startsWith('/*') ? ' ' : GONE;
  });

const shown = (statement: string): string =>
  statement.length > LONGEST ? `${statement.slice(0, LONGEST)}${GONE}` : statement;

const withoutParams = (message: string, params: readonly unknown[]): string =>
  params
    .filter((param) => typeof param === 'string' || typeof param === 'number')
    .map(String)
    .reduce(
      (text, param) => text.replaceAll(param.length > 5 ? param : `"${param}"`, param.length > 5 ? GONE : `"${GONE}"`),
      message,
    );

/** Postgres puts names and values alike in double quotes. What isn't a known name goes, up to the last quote: a value may hold quotes of its own. */
const withoutQuoted = (message: string, names: ReadonlySet<string>): string => {
  const quoted = [...message.matchAll(/"([^"]*)"?/g)];
  const isBroken = (message.split('"').length - 1) % 2 === 1;
  const first = isBroken ? quoted[0] : quoted.find(([, part]) => !part?.split('.').every((name) => names.has(name)));
  if (!first) return message;
  const end = isBroken ? message.length : message.lastIndexOf('"') + 1;
  return `${message.slice(0, first.index)}"${GONE}"${message.slice(end)}`;
};

/** A fault that Postgres gave, with everything that helps to find it and no value. */
export class StatementFault extends pg.DatabaseError {
  readonly statement: string;

  constructor(message: string, statement: string) {
    super(message, message.length, 'error');
    this.statement = statement;
  }
}

/**
 * INV-13: a value may be a key or a person's own text, and an error ends up in a log. Postgres writes values into the
 * message, and into `detail`, `where` and `internalQuery`, which are left out whole.
 */
export const withoutValues = (thrown: unknown, text: string, params: readonly unknown[] = []): unknown => {
  if (!(thrown instanceof pg.DatabaseError)) return thrown;
  const { severity, code, position, schema, table, column, dataType, constraint, file, line, routine } = thrown;
  const statement = withoutLiterals(text);
  const given = [schema, table, column, dataType, constraint].filter((name) => name !== undefined);
  const names = new Set([GONE, ...given, ...(statement.match(/[\p{L}_][\p{L}\p{N}_$]*/gu) ?? [])]);
  const clean = (words: string): string => withoutQuoted(withoutParams(words, params), names);
  const hint = thrown.hint === undefined ? undefined : clean(thrown.hint);
  const fault = new StatementFault(clean(thrown.message), shown(statement));
  const kept = { hint, severity, code, position, schema, table, column, dataType, constraint, file, line, routine };
  return Object.assign(fault, kept);
};

/** Drizzle writes the values of a statement that failed into its own error. This is the same error without them. */
export const withoutDrizzleValues = (thrown: unknown): unknown =>
  thrown instanceof DrizzleQueryError
    ? new DrizzleQueryError(shown(withoutLiterals(thrown.query)), [], thrown.cause)
    : thrown;
