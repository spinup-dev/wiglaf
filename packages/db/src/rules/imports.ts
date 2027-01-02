export type FromStatement = { index: number; clause: string; specifier: string };

const matchesOf = (text: string, pattern: RegExp, build: (match: RegExpMatchArray) => FromStatement): FromStatement[] =>
  [...text.matchAll(pattern)].map(build);

/** Static imports and re-exports, side-effect imports, and dynamic import()/require(). */
export const fromStatements = (text: string): FromStatement[] => {
  const staticFrom = matchesOf(text, /^[ \t]*(?:import|export)\b([^;]*?)\bfrom\s*['"]([^'"]+)['"]/gm, (match) => ({
    index: match.index ?? 0,
    clause: match[1] ?? '',
    specifier: match[2] ?? '',
  }));
  const sideEffect = matchesOf(text, /^[ \t]*import\s*['"]([^'"]+)['"]/gm, (match) => ({
    index: match.index ?? 0,
    clause: '',
    specifier: match[1] ?? '',
  }));
  const dynamic = matchesOf(text, /\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g, (match) => ({
    index: match.index ?? 0,
    clause: '',
    specifier: match[1] ?? '',
  }));
  return [...staticFrom, ...sideEffect, ...dynamic].sort((a, b) => a.index - b.index);
};
