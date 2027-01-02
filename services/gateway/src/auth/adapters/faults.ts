/** Where the log lines go. Each has words of our own, and never an address, a link, a token or a key. */
export type Log = (line: Readonly<Record<string, string>>) => void;

const LONGEST = 80;
const DEEPEST = 5;

const textOf = (from: object, key: 'code' | 'constraint'): string | undefined => {
  const value: unknown = Reflect.get(from, key);
  return typeof value === 'string' ? value : undefined;
};

/** What may be told about a fault: its kind, and the code and the rule that Postgres names. Its message may quote somebody's words. */
export const tellable = (thrown: unknown): Readonly<Record<string, string>> => {
  let at = thrown;
  for (let depth = 0; depth < DEEPEST && at instanceof Error; depth += 1) {
    const code = textOf(at, 'code');
    const constraint = textOf(at, 'constraint');
    if (code) return { kind: at.name, code, ...(constraint ? { constraint } : {}) };
    at = at.cause;
  }
  return thrown instanceof Error ? { kind: thrown.name } : {};
};

/** Better Auth puts addresses behind a colon, so its words are kept only up to there. */
export const fromBetterAuth =
  (log: Log) =>
  (_level: string, message: string, ...rest: readonly unknown[]): void => {
    const words = (message.split(':')[0] ?? '').slice(0, LONGEST);
    log({ what: 'sign_in', words, ...tellable(rest.find((one) => one instanceof Error)) });
  };
