const blankRange = (out: string[], from: number, to: number): void => {
  for (let i = from; i < to; i += 1) if (out[i] !== '\n') out[i] = ' ';
};

const skipQuoted = (text: string, start: number, mode: 'js' | 'sql'): number => {
  const quote = text[start];
  let i = start + 1;
  while (i < text.length) {
    if (mode === 'js' && text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] === quote) {
      if (mode === 'sql' && text[i + 1] === quote) {
        i += 2;
        continue;
      }
      return i + 1;
    }
    i += 1;
  }
  return text.length;
};

const skipBlockComment = (text: string, start: number): number => {
  const end = text.indexOf('*/', start + 2);
  return end === -1 ? text.length : end + 2;
};

type Skip = { stop: number; blank: boolean };

const skipAt = (text: string, i: number, mode: 'js' | 'sql', linePrefix: string): Skip | null => {
  const ch = text[i];
  const next = text[i + 1];
  if (ch === "'" || (mode === 'js' && (ch === '"' || ch === '`'))) {
    return { stop: skipQuoted(text, i, mode), blank: false };
  }
  if (ch === '/' && next === '*') return { stop: skipBlockComment(text, i), blank: true };
  if (ch === linePrefix[0] && next === linePrefix[1]) {
    const newline = text.indexOf('\n', i + 2);
    return { stop: newline === -1 ? text.length : newline, blank: true };
  }
  return null;
};

/** Replaces comments with spaces while keeping every newline, so line numbers stay exact. */
export const blankComments = (text: string, mode: 'js' | 'sql'): string => {
  const out = text.split('');
  const linePrefix = mode === 'js' ? '//' : '--';
  let i = 0;
  while (i < text.length) {
    const skip = skipAt(text, i, mode, linePrefix);
    if (!skip) {
      i += 1;
      continue;
    }
    if (skip.blank) blankRange(out, i, skip.stop);
    i = skip.stop;
  }
  return out.join('');
};
