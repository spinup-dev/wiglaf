export type Token = {
  readonly kind: 'word' | 'name' | 'text' | 'symbol';
  /** A word in small letters, a quoted name or a text without its quotes. */
  readonly value: string;
  readonly line: number;
};

const PIECE =
  /(?<skip>--[^\n]*|\/\*[\s\S]*?\*\/|\s+)|(?<body>\$(?<tag>\w*)\$[\s\S]*?\$\k<tag>\$)|'(?<text>(?:''|[^'])*)'|"(?<name>(?:""|[^"])*)"|(?<word>\w+)|(?<symbol>.)/g;

const tokenOf = (groups: Record<string, string | undefined>, line: number): Token | null => {
  if (groups.skip !== undefined) return null;
  if (groups.word !== undefined) return { kind: 'word', value: groups.word.toLowerCase(), line };
  if (groups.symbol !== undefined) return { kind: 'symbol', value: groups.symbol, line };
  if (groups.name !== undefined) return { kind: 'name', value: groups.name.replaceAll('""', '"'), line };
  return { kind: 'text', value: (groups.text ?? groups.body ?? '').replaceAll("''", "'"), line };
};

export const tokensOf = (sql: string): readonly Token[] => {
  const tokens: Token[] = [];
  let line = 1;
  for (const match of sql.matchAll(PIECE)) {
    const token = tokenOf(match.groups ?? {}, line);
    if (token) tokens.push(token);
    line += match[0].split('\n').length - 1;
  }
  return tokens;
};

export const isSymbol = (token: Token | undefined, value: string): boolean =>
  token?.kind === 'symbol' && token.value === value;

/** True when these words stand one after the other from `at`. */
export const wordsAt = (tokens: readonly Token[], at: number, ...words: readonly string[]): boolean =>
  words.every((word, i) => tokens[at + i]?.kind === 'word' && tokens[at + i]?.value === word);

export const has = (tokens: readonly Token[], ...words: readonly string[]): boolean =>
  tokens.some((_, i) => wordsAt(tokens, i, ...words));

/** Cuts at a sign, but not at one inside brackets. */
export const splitAt = (tokens: readonly Token[], sign: string): readonly (readonly Token[])[] => {
  const parts: Token[][] = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (isSymbol(token, '(')) depth += 1;
    if (isSymbol(token, ')')) depth -= 1;
    if (depth === 0 && isSymbol(token, sign)) parts.push([]);
    else parts.at(-1)?.push(token);
  }
  return parts;
};
