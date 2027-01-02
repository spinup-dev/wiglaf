import { hasSayCall, tokenFaults } from './join-sentences.ts';
import { stripComments } from './lexical.ts';
import { tokenize } from './tokenizer.ts';
import { type ExprPart, type JsSlot, type JsxChild, type JsxElement, parseTsx } from './tsx.ts';
import type { Files } from './word-files.ts';

const DATE_CALL =
  /\.(?:toLocaleDateString|toLocaleTimeString|toLocaleString|toDateString|toTimeString|toLocaleFormat)\s*\(/;
const CLOCK_CALL = /\.get(?:Hours|Minutes|Seconds|Date|Month|FullYear|Time)\s*\(/;
const MONEY_SIGN = /[₹€£¥]/;
const MONEY_STRING = /(['"])\s*\$\s*(?:\d[\d,.]*)?\s*\1/;
const MONEY_TEMPLATE = /`[^`]*\$\$\{/;
const INTL_CALL = /\bIntl\.\w+/;
const TO_FIXED = /\.toFixed\s*\(/;

const lineAt = (source: string, index: number): number => {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) if (source[i] === '\n') line++;
  return line;
};

const isUiFile = (path: string): boolean =>
  /^apps\//.test(path) || /^packages\/ui-[^/]+\//.test(path) || /^packages\/blocks\/[^/]+\/(web|mobile)\//.test(path);

const formatFault = (line: string): string | undefined => {
  if (INTL_CALL.test(line)) return 'formats with Intl outside packages/i18n';
  if (DATE_CALL.test(line)) return 'formats a date or hour by hand';
  if (TO_FIXED.test(line)) return 'formats a number by hand';
  if (CLOCK_CALL.test(line) && (line.includes('`') || line.includes('+'))) return 'makes an hour by hand';
  if (MONEY_SIGN.test(line) || MONEY_STRING.test(line) || MONEY_TEMPLATE.test(line)) {
    return 'makes an amount by hand';
  }
  return undefined;
};

type FileCtx = { path: string; raw: string; ui: boolean; out: Map<number, string> };

const record = (ctx: FileCtx, line: number, why: string): void => {
  if (!ctx.out.has(line)) ctx.out.set(line, `${ctx.path}:${line} ${why}`);
};

const analyzeSlot = (ctx: FileCtx, slot: JsSlot): void => {
  const tokens = tokenize(slot.text, slot.pos);
  for (const fault of tokenFaults(tokens, ctx.ui)) record(ctx, lineAt(ctx.raw, fault.pos), fault.reason);
  const clean = stripComments(slot.text);
  const startLine = lineAt(ctx.raw, slot.pos);
  clean.split('\n').forEach((line, index) => {
    const fault = formatFault(line);
    if (fault) record(ctx, startLine + index, fault);
  });
};

const slotHasCode = (slot: JsSlot): boolean => tokenize(slot.text).length > 0;

const partHasCode = (part: ExprPart): boolean => part.kind === 'element' || slotHasCode(part.slot);

const partsHaveCode = (parts: readonly ExprPart[]): boolean => parts.some(partHasCode);

const partHasSay = (part: ExprPart): boolean =>
  part.kind === 'element' ? elementContainsSay(part.element) : hasSayCall(tokenize(part.slot.text));

const partsHaveSay = (parts: readonly ExprPart[]): boolean => parts.some(partHasSay);

function elementContainsSay(element: JsxElement): boolean {
  const attrParts = element.attrs.flatMap((attr) => attr.parts ?? []);
  if (partsHaveSay(attrParts)) return true;
  return element.children.some((child) => {
    if (child.kind === 'expr') return partsHaveSay(child.parts);
    if (child.kind === 'element') return elementContainsSay(child.element);
    return false;
  });
}

const childHasSay = (child: JsxChild): boolean => child.kind === 'expr' && partsHaveSay(child.parts);

const childMeaningful = (child: JsxChild): boolean => {
  if (child.kind === 'text') return child.text.trim().length > 0;
  if (child.kind === 'expr') return partsHaveCode(child.parts);
  return false;
};

const childArea = (child: JsxChild): number => (child.kind === 'element' ? child.element.pos : child.pos);

const visitPart = (ctx: FileCtx, part: ExprPart): void => {
  if (part.kind === 'element') joinElements(ctx, part.element);
};

const visitChild = (ctx: FileCtx, child: JsxChild): void => {
  if (child.kind === 'element') joinElements(ctx, child.element);
  if (child.kind === 'expr') for (const part of child.parts) visitPart(ctx, part);
};

function joinElements(ctx: FileCtx, element: JsxElement): void {
  const shown = element.children.filter(childMeaningful);
  if (shown.length > 1 && shown.some(childHasSay)) {
    const first = shown.find(childHasSay) ?? shown[0];
    const line = lineAt(ctx.raw, first ? childArea(first) : element.pos);
    record(ctx, line, 'joins words and a sentence in one box');
  }
  for (const child of element.children) visitChild(ctx, child);
  for (const attr of element.attrs) for (const part of attr.parts ?? []) visitPart(ctx, part);
}

const pathExempt = (path: string): boolean =>
  /^packages\/i18n\//.test(path) ||
  /\.(test|spec)\.(tsx?|mts|mjs|jsx?)$/.test(path) ||
  /(^|\/)generated(\.|\/)/.test(path) ||
  /(^|\/)drawn(?:-[^/]+)?\.(tsx?|jsx?)$/.test(path);

const codeFile = (path: string): boolean => /\.(tsx?|mts|jsx?|mjs)$/.test(path) && !pathExempt(path);

const fileFaults = (path: string, raw: string): string[] => {
  const parsed = parseTsx(raw, /\.(tsx|jsx)$/.test(path));
  const out = new Map<number, string>();
  const ctx: FileCtx = { path, raw, ui: isUiFile(path), out };
  for (const slot of parsed.jsRanges) analyzeSlot(ctx, slot);
  for (const element of parsed.elements) joinElements(ctx, element);
  return [...out.entries()].sort(([a], [b]) => a - b).map(([, fault]) => fault);
};

export const codeSentenceFaults = (files: Files): string[] =>
  Object.entries(files).flatMap(([path, raw]) => (codeFile(path) ? fileFaults(path, raw) : []));
