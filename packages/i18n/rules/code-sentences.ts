import { type JsxChild, type JsxElement, jsxElements, skipQuoted } from './tsx.ts';
import type { Files } from './word-files.ts';

const SAY_CALL = /\b(?:t|say)\s*\(/;
const DATE_CALL =
  /\.(?:toLocaleDateString|toLocaleTimeString|toLocaleString|toDateString|toTimeString|toLocaleFormat)\s*\(/;
const CLOCK_CALL = /\.get(?:Hours|Minutes|Seconds|Date|Month|FullYear|Time)\s*\(/;
const MONEY_SIGN = /[₹€£¥]/;
const MONEY_LITERAL = /(['"`])\s*\$\s*\1/;
const JOIN = /\.join\s*\(\s*(['"`])([^'"`]*)\1\s*\)/g;

const commentEnd = (source: string, start: number): number => {
  if (source[start + 1] === '/') {
    const end = source.indexOf('\n', start);
    return end < 0 ? source.length : end;
  }
  const end = source.indexOf('*/', start + 2);
  return end < 0 ? source.length : end + 2;
};

const blank = (out: string[], from: number, to: number): void => {
  for (let j = from; j < to; j++) if (out[j] !== '\n') out[j] = ' ';
};

const stripComments = (source: string): string => {
  const out = source.split('');
  let i = 0;
  while (i < source.length) {
    const c = source[i] ?? '';
    if (c === "'" || c === '"' || c === '`') {
      i = skipQuoted(source, i);
    } else if (c === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) {
      const end = commentEnd(source, i);
      blank(out, i, end);
      i = end;
    } else {
      i++;
    }
  }
  return out.join('');
};

const lineAt = (source: string, index: number): number => {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) if (source[i] === '\n') line++;
  return line;
};

const isUiFile = (path: string): boolean =>
  /^apps\//.test(path) || /^packages\/ui-[^/]+\//.test(path) || /^packages\/blocks\/[^/]+\/(web|mobile)\//.test(path);

const joinFault = (line: string, says: boolean): string | undefined => {
  if (!says) return undefined;
  if (/\)\s*\+|\+\s*(?:t|say)\s*\(/.test(line)) return 'joins a sentence with +';
  if (/`[^`]*\$\{[^}]*\b(?:t|say)\s*\(/.test(line)) return 'joins a sentence in a template';
  if (/\.(?:concat|join)\s*\(/.test(line)) return 'joins a sentence with concat or join';
  return undefined;
};

const formatFault = (line: string): string | undefined => {
  if (/\bIntl\.\w+/.test(line)) return 'formats with Intl outside packages/i18n';
  if (DATE_CALL.test(line)) return 'formats a date or hour by hand';
  if (/\.toFixed\s*\(/.test(line)) return 'formats a number by hand';
  if (line.includes('`') && CLOCK_CALL.test(line)) return 'makes an hour by hand';
  if (MONEY_SIGN.test(line) || MONEY_LITERAL.test(line)) return 'makes an amount by hand';
  return undefined;
};

const hasListJoin = (line: string): boolean => {
  for (const match of line.matchAll(JOIN)) {
    if (/\S/.test(match[2] ?? '')) return true;
  }
  return /\.join\(\s*\)/.test(line);
};

const lineFault = (path: string, line: string): string | undefined =>
  joinFault(line, SAY_CALL.test(line)) ??
  (isUiFile(path) && hasListJoin(line) ? 'makes a list by hand instead of Intl.ListFormat' : undefined) ??
  formatFault(line);

const hasSay = (inner: string): boolean => SAY_CALL.test(inner);

const meaningful = (child: JsxChild): boolean => {
  if (child.kind === 'text') return child.text.trim().length > 0;
  if (child.kind === 'expr') return child.inner.trim().length > 0;
  return false;
};

const childContainsSay = (child: JsxChild): boolean => child.kind === 'expr' && hasSay(child.inner);

const childArea = (child: JsxChild): number => (child.kind === 'element' ? child.element.pos : child.pos);

const walkJoinedJsx = (path: string, source: string, element: JsxElement, out: Map<number, string>): void => {
  const shown = element.children.filter(meaningful);
  if (shown.length > 1 && shown.some(childContainsSay)) {
    const first = shown.find(childContainsSay) ?? shown[0];
    const line = lineAt(source, first ? childArea(first) : element.pos);
    out.set(line, `${path}:${line} joins words and a sentence in one box`);
  }
  for (const child of element.children) {
    if (child.kind === 'element') walkJoinedJsx(path, source, child.element, out);
  }
};

const pathExempt = (path: string): boolean =>
  /^packages\/i18n\//.test(path) ||
  /\.(test|spec)\.(tsx?|mts|mjs|jsx?)$/.test(path) ||
  /(^|\/)generated(\.|\/)/.test(path);

const codeFile = (path: string): boolean => /\.(tsx?|mts|jsx?|mjs)$/.test(path) && !pathExempt(path);

const fileFaults = (path: string, raw: string): string[] => {
  const source = stripComments(raw);
  const byLine = new Map<number, string>();
  source.split('\n').forEach((line, index) => {
    const fault = lineFault(path, line);
    if (fault) byLine.set(index + 1, `${path}:${index + 1} ${fault}`);
  });
  for (const element of jsxElements(source)) walkJoinedJsx(path, source, element, byLine);
  return [...byLine.entries()].sort(([a], [b]) => a - b).map(([, fault]) => fault);
};

export const codeSentenceFaults = (files: Files): string[] =>
  Object.entries(files).flatMap(([path, raw]) => (codeFile(path) ? fileFaults(path, raw) : []));
