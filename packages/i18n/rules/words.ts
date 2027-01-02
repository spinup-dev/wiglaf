import { drawnText } from './entities.ts';
import { shownStringPositions, spreadStringPositions } from './expression.ts';
import { type ExprPart, type JsSlot, type JsxElement, parseTsx, VISIBLE_PROPS } from './tsx.ts';
import { type Files, lineOfEntry, readWordFile } from './word-files.ts';

const BANNED = /\b(actor|sandbox|token|tier|llm)s?\b/i;
const hasLetter = (text: string): boolean => /\p{L}/u.test(text);

const lineAt = (source: string, index: number): number => {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) if (source[i] === '\n') line++;
  return line;
};

const componentFile = (path: string): boolean => {
  if (!/\.tsx$/.test(path)) return false;
  if (/\.(test|spec|stories)\.tsx?$/.test(path) || /(^|\/)drawn\.tsx$/.test(path)) return false;
  return (
    /^packages\/blocks\/[^/]+\/(web|mobile)\//.test(path) || /^apps\//.test(path) || /^packages\/ui-[^/]+\//.test(path)
  );
};

const wordFileFaults = (path: string, raw: string): string[] => {
  const parsed = readWordFile(path, raw);
  if (!parsed) return [];
  if (parsed.parseError) return [`${path}:1 ${parsed.parseError}`];
  const faults: string[] = [];
  for (const [entryPath, value] of Object.entries(parsed.entries)) {
    const clean = value.replace(/\{\{[^}]*\}\}/g, '');
    const found = BANNED.exec(clean);
    if (!found) continue;
    const at = lineOfEntry(parsed, entryPath);
    faults.push(`${path}:${at} "${found[1]?.toLowerCase()}" may never show in ${entryPath}`);
  }
  return faults;
};

type Ctx = { path: string; source: string; out: Map<number, string> };
const WHY = 'text in a component must come from a word file';

const addFault = (ctx: Ctx, pos: number, why: string): void => {
  const line = lineAt(ctx.source, pos);
  ctx.out.set(line, `${ctx.path}:${line} ${why}`);
};

const addText = (ctx: Ctx, text: string, pos: number): void => {
  if (hasLetter(drawnText(text))) addFault(ctx, pos, WHY);
};

const walkSlot = (ctx: Ctx, slot: JsSlot): void => {
  for (const pos of shownStringPositions(slot.text)) addFault(ctx, slot.pos + pos, WHY);
};

const walkParts = (ctx: Ctx, parts: readonly ExprPart[]): void => {
  for (const part of parts) {
    if (part.kind === 'js') walkSlot(ctx, part.slot);
    else walkElement(ctx, part.element);
  }
};

const walkElements = (ctx: Ctx, parts: readonly ExprPart[]): void => {
  for (const part of parts) if (part.kind === 'element') walkElement(ctx, part.element);
};

const walkAttr = (ctx: Ctx, { name, kind, text = '', pos, parts = [] }: JsxElement['attrs'][number]): void => {
  if (kind === 'spread') for (const at of spreadStringPositions(parts)) addFault(ctx, at, WHY);
  if (!VISIBLE_PROPS.has(name)) {
    walkElements(ctx, parts);
    return;
  }
  if (kind === 'string') addText(ctx, text, pos + 1);
  walkParts(ctx, parts);
};

const walkChild = (ctx: Ctx, child: JsxElement['children'][number]): void => {
  if (child.kind === 'text') addText(ctx, child.text, child.pos);
  if (child.kind === 'expr') walkParts(ctx, child.parts);
  if (child.kind === 'element') walkElement(ctx, child.element);
};

const walkElement = (ctx: Ctx, element: JsxElement): void => {
  for (const attr of element.attrs) walkAttr(ctx, attr);
  for (const child of element.children) walkChild(ctx, child);
};

const componentFaults = (path: string, source: string): string[] => {
  const out = new Map<number, string>();
  const ctx: Ctx = { path, source, out };
  for (const element of parseTsx(source).elements) walkElement(ctx, element);
  return [...out.entries()].sort(([a], [b]) => a - b).map(([, fault]) => fault);
};

/** I18-1: no text in components, and no word that may never show in a word file. */
export const wordFaults = (files: Files): string[] =>
  Object.entries(files).flatMap(([path, raw]) => {
    if (/\/words\/[^/]+\.json$/.test(path)) return wordFileFaults(path, raw);
    if (componentFile(path)) return componentFaults(path, raw);
    return [];
  });
