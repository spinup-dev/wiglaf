const endOfQuoted = (text: string, start: number): number => {
  const quote = text[start];
  for (let i = start + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === quote) return i + 1;
    // Only a template goes over lines. So this was no string, but a quote inside a regular expression.
    else if (text[i] === '\n' && quote !== '`') return i;
  }
  return text.length;
};

const endOf = (text: string, mark: string, from: number): number => {
  const at = text.indexOf(mark, from);
  return at === -1 ? text.length : at;
};

/** Where the string or comment that begins here ends. Null when neither does. */
const pieceAt = (text: string, i: number): { readonly end: number; readonly comment: boolean } | null => {
  if (text.startsWith('//', i)) return { end: endOf(text, '\n', i), comment: true };
  if (text.startsWith('/*', i)) return { end: endOf(text, '*/', i + 2) + 2, comment: true };
  if (/['"`]/.test(text[i] ?? '')) return { end: endOfQuoted(text, i), comment: false };
  return null;
};

/** TypeScript with its comments blanked out. Every line keeps its number. */
export const withoutComments = (text: string): string => {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const piece = pieceAt(text, i);
    const end = piece?.end ?? i + 1;
    const part = text.slice(i, end);
    out += piece?.comment ? part.replace(/[^\n]/g, ' ') : part;
    i = end;
  }
  return out;
};
