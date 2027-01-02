const ALLOW_REGEX = new Set([
  'return',
  'throw',
  'case',
  'delete',
  'void',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'yield',
  'await',
  'else',
  'do',
]);

const NO_REGEX_BEFORE = new Set([')', ']', '}', "'", '"', '`']);

export const isIdentStart = (c: string): boolean => /[A-Za-z_$\u0080-\uffff]/.test(c);
export const isIdentPart = (c: string): boolean => /[\w$\u0080-\uffff]/.test(c);
export const isSpace = (c: string): boolean => /\s/.test(c);
export const isCommentStart = (source: string, start: number): boolean =>
  source[start] === '/' && (source[start + 1] === '/' || source[start + 1] === '*');
export const wordAllowsRegex = (word: string): boolean => ALLOW_REGEX.has(word);

export const skipCommentAt = (source: string, start: number): number => {
  if (source[start + 1] === '/') {
    const end = source.indexOf('\n', start + 2);
    return end < 0 ? source.length : end;
  }
  const end = source.indexOf('*/', start + 2);
  return end < 0 ? source.length : end + 2;
};

export const skipQuoted = (source: string, start: number): number => {
  const quote = source[start] ?? '';
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === '\\') i += 2;
    else if (source[i] === quote) return i + 1;
    else i++;
  }
  return source.length;
};

const skipRegexClass = (source: string, start: number): number => {
  let i = start;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === ']') return i + 1;
    i++;
  }
  return source.length;
};

const regexBodyEnd = (source: string, start: number): number => {
  let i = start + 1;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '\n') return i;
    if (c === '[') {
      i = skipRegexClass(source, i + 1);
      continue;
    }
    if (c === '/') return i;
    i++;
  }
  return source.length;
};

export const skipRegex = (source: string, start: number): number => {
  const bodyEnd = regexBodyEnd(source, start);
  if (source[bodyEnd] !== '/') return bodyEnd;
  let i = bodyEnd + 1;
  while (/[a-z]/i.test(source[i] ?? '')) i++;
  return i;
};

export const regexAllowedAt = (source: string, start: number): boolean => {
  let i = start - 1;
  while (i >= 0 && isSpace(source[i] ?? '')) i--;
  if (i < 0) return true;
  const c = source[i] ?? '';
  if (!isIdentPart(c)) return !NO_REGEX_BEFORE.has(c);
  let j = i;
  while (j >= 0 && isIdentPart(source[j] ?? '')) j--;
  return wordAllowsRegex(source.slice(j + 1, i + 1));
};

const skipBraceContent = (source: string, start: number): number => {
  let depth = 0;
  let i = start;
  while (i < source.length) {
    const skipped = skipNonCode(source, i);
    if (skipped !== i) {
      i = skipped;
      continue;
    }
    const c = source[i] ?? '';
    if (c === '{') {
      depth++;
      i++;
      continue;
    }
    if (c !== '}') {
      i++;
      continue;
    }
    if (depth === 0) return i + 1;
    depth--;
    i++;
  }
  return source.length;
};

export const skipTemplate = (source: string, start: number): number => {
  let i = start + 1;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '`') return i + 1;
    if (c === '$' && source[i + 1] === '{') {
      i = skipBraceContent(source, i + 2);
      continue;
    }
    i++;
  }
  return source.length;
};

export const skipNonCode = (source: string, start: number): number => {
  const c = source[start] ?? '';
  if (isCommentStart(source, start)) return skipCommentAt(source, start);
  if (c === "'" || c === '"') return skipQuoted(source, start);
  if (c === '`') return skipTemplate(source, start);
  if (c === '/' && regexAllowedAt(source, start)) return skipRegex(source, start);
  return start;
};

const blankComment = (out: string[], from: number, to: number): void => {
  for (let j = from; j < to; j++) if (out[j] !== '\n') out[j] = ' ';
};

export const stripComments = (source: string): string => {
  const out = source.split('');
  let i = 0;
  while (i < source.length) {
    const skipped = skipNonCode(source, i);
    if (skipped === i) {
      i++;
      continue;
    }
    if (isCommentStart(source, i)) blankComment(out, i, skipped);
    i = skipped;
  }
  return out.join('');
};
