import type { Token } from './types.ts';

const SQL_TOKEN =
  /--[^\n]*|\/\*[\s\S]*?\*\/|\s+|\$[A-Za-z_0-9]*\$[\s\S]*?\$[A-Za-z_0-9]*\$|'(?:''|[^'])*'|"(?:""|[^"])*"|[A-Za-z_][A-Za-z0-9_$]*|[0-9]+(?:\.[0-9]+)?|./g;

const isTrivia = (raw: string): boolean => /^\s/.test(raw) || raw.startsWith('--') || raw.startsWith('/*');

const kindOf = (raw: string): Token['kind'] => {
  const first = raw[0] ?? '';
  if (first === "'" || first === '$') return 'string';
  if (first === '"') return 'ident';
  if (/[A-Za-z0-9_]/.test(first)) return 'word';
  return 'symbol';
};

const unquote = (raw: string, kind: Token['kind']): string => {
  if (kind === 'string' && raw.startsWith("'")) return raw.slice(1, -1).replaceAll("''", "'");
  if (kind === 'ident') return raw.slice(1, -1).replaceAll('""', '"');
  return raw;
};

const tokenFrom = (raw: string, line: number): Token | null => {
  if (isTrivia(raw)) return null;
  const kind = kindOf(raw);
  return { kind, value: unquote(raw, kind), line };
};

const newlines = (text: string): number => (text.match(/\n/g) ?? []).length;

export const tokenizeSql = (text: string): Token[] => {
  const tokens: Token[] = [];
  let line = 1;
  for (const match of text.matchAll(SQL_TOKEN)) {
    const raw = match[0];
    const token = tokenFrom(raw, line);
    if (token) tokens.push(token);
    line += newlines(raw);
  }
  return tokens;
};
