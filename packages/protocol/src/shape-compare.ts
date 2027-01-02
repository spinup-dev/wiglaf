type Json = Record<string, unknown>;
type Ctx = { lastRoot: unknown; nowRoot: unknown; faults: string[] };

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const wordsOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** A JSON pointer inside a document, normally a `$ref` to a definition in the same one. */
const follow = (root: unknown, node: unknown): unknown => {
  const way = isObject(node) ? node.$ref : undefined;
  if (typeof way !== 'string' || !way.startsWith('#/')) return node;
  const keys = way
    .slice(2)
    .split('/')
    .map((key) => decodeURIComponent(key).replaceAll('~1', '/').replaceAll('~0', '~'));
  return keys.reduce<unknown>((at, key) => (isObject(at) ? at[key] : undefined), root);
};

const constant = (schema: unknown): unknown => (isObject(schema) ? schema.const : undefined);

/** What tells one form in a list apart: the word of a message, or of a choice. */
const keyOf = (root: unknown, variant: unknown): string | undefined => {
  const schema = follow(root, variant);
  if (!isObject(schema)) return undefined;
  const word = constant(schema);
  if (word !== undefined) return `word:${String(word)}`;
  const fields = isObject(schema.properties) ? schema.properties : {};
  const type = constant(fields.type);
  return type === undefined ? undefined : `message:${String(type)}`;
};

const toldOf = (key: string): string => key.slice(key.indexOf(':') + 1);
const META = new Set(['$schema', 'description', 'title', '$comment', 'examples']);

const partnersOf = (root: unknown, variants: unknown[]): { keyed: Map<string, unknown>; plain: unknown[] } => {
  const keyed = new Map<string, unknown>();
  const plain: unknown[] = [];
  for (const variant of variants) {
    const key = keyOf(root, variant);
    if (key === undefined) plain.push(variant);
    else keyed.set(key, variant);
  }
  return { keyed, plain };
};

const trialFaults = (ctx: Ctx, last: unknown, now: unknown, path: string): string[] => {
  const trial: Ctx = { lastRoot: ctx.lastRoot, nowRoot: ctx.nowRoot, faults: [] };
  compare(trial, follow(ctx.lastRoot, last), follow(ctx.nowRoot, now), path);
  return trial.faults;
};

const bestPartner = (
  ctx: Ctx,
  variant: unknown,
  remaining: unknown[],
  path: string,
): { index: number; faults: string[] } => {
  let best = { index: 0, faults: trialFaults(ctx, variant, remaining[0], path) };
  for (let index = 1; index < remaining.length && best.faults.length > 0; index += 1) {
    const faults = trialFaults(ctx, variant, remaining[index], path);
    if (faults.length < best.faults.length) best = { index, faults };
  }
  return best;
};

const compareChoices = (ctx: Ctx, last: unknown[], now: unknown[], path: string): void => {
  const { keyed, plain } = partnersOf(ctx.nowRoot, now);
  const remaining = [...plain];
  for (const variant of last) {
    const key = keyOf(ctx.lastRoot, variant);
    if (key === undefined) {
      if (remaining.length === 0) {
        ctx.faults.push(`${path} is shorter and says nothing which one went`);
        continue;
      }
      const { index, faults } = bestPartner(ctx, variant, remaining, path);
      remaining.splice(index, 1);
      ctx.faults.push(...faults);
      continue;
    }
    const partner = keyed.get(key);
    if (partner === undefined) {
      ctx.faults.push(`${path} lost ${toldOf(key)}`);
      continue;
    }
    keyed.delete(key);
    compare(ctx, follow(ctx.lastRoot, variant), follow(ctx.nowRoot, partner), `${path}/${toldOf(key)}`);
  }
};

const compareWords = (last: unknown, now: unknown, path: string, faults: string[]): void => {
  const right = wordsOf(now);
  for (const word of wordsOf(last)) if (!right.includes(word)) faults.push(`${path} lost the word ${String(word)}`);
};

const compareRequired = (last: unknown, now: unknown, path: string, faults: string[]): void => {
  const before = wordsOf(last);
  for (const field of wordsOf(now)) if (!before.includes(field)) faults.push(`${path} now needs ${String(field)}`);
};

const skipKey = (key: string): boolean => key === 'required' || key === 'enum' || key === 'additionalProperties' || META.has(key);

// Names inside these maps are data, even when they spell a schema keyword.
const maps = new Set(['properties', 'patternProperties', '$defs', 'definitions']);

const compareNames = (ctx: Ctx, last: Json, now: Json, path: string): void => {
  for (const [name, schema] of Object.entries(last)) {
    if (!Object.hasOwn(now, name)) ctx.faults.push(`${path}/${name} is gone`);
    else compare(ctx, schema, now[name], `${path}/${name}`);
  }
};

const restrictions = new Set([
  'type', 'const', 'enum', 'pattern', 'format', 'minLength', 'maxLength',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
  'minItems', 'maxItems', 'items', 'prefixItems', 'contains', 'uniqueItems', 'minProperties', 'maxProperties',
  'propertyNames', 'allOf', 'anyOf', 'oneOf', 'not',
]);

// Prefix items constrain positions, so a new position or a tighter one can reject older data.
const compareTuple = (ctx: Ctx, last: unknown, now: unknown, path: string): void => {
  if (!Array.isArray(last) || !Array.isArray(now)) {
    compare(ctx, last, now, path);
    return;
  }
  if (now.length > last.length) ctx.faults.push(`${path} now restricts prefixItems`);
  if (now.length < last.length) ctx.faults.push(`${path} is shorter`);
  for (let index = 0; index < Math.min(last.length, now.length); index += 1) {
    compare(ctx, last[index], now[index], `${path}/${index}`);
  }
};

const checkRestrictions = (last: Json, now: Json, path: string, faults: string[]): void => {
  for (const key of Object.keys(now)) {
    if (restrictions.has(key) && !Object.hasOwn(last, key)) faults.push(`${path} now restricts ${key}`);
  }
};

// Omission allows extras. Only clients may open a formerly closed object.
const compareExtras = (ctx: Ctx, last: Json, now: Json, path: string): void => {
  const before = last.additionalProperties ?? true;
  const after = now.additionalProperties ?? true;
  if (path.startsWith('/client/') && before === false && after === true) return;
  if (before !== after) compare(ctx, before, after, `${path}/additionalProperties`);
};

const compareField = (ctx: Ctx, key: string, docs: { last: Json; now: Json }, at: string): void => {
  const last = docs.last[key];
  const now = docs.now[key];
  if (!Object.hasOwn(docs.now, key)) ctx.faults.push(`${at} is gone`);
  else if (maps.has(key) && isObject(last) && isObject(now)) compareNames(ctx, last, now, at);
  else if (key === 'prefixItems') compareTuple(ctx, last, now, at);
  else compare(ctx, last, now, at);
};

const compareFields = (ctx: Ctx, last: Json, now: Json, path: string): void => {
  compareExtras(ctx, last, now, path);
  checkRestrictions(last, now, path, ctx.faults);
  compareRequired(last.required, now.required, path, ctx.faults);
  if (last.enum !== undefined) compareWords(last.enum, now.enum, path, ctx.faults);
  for (const key of Object.keys(last)) {
    if (!skipKey(key)) compareField(ctx, key, { last, now }, `${path}/${key}`);
  }
};

const compare = (ctx: Ctx, last: unknown, now: unknown, path: string): void => {
  if (isObject(last) && isObject(now)) compareFields(ctx, last, now, path);
  else if (Array.isArray(last) && Array.isArray(now)) compareChoices(ctx, last, now, path);
  else if (!Object.is(last, now)) ctx.faults.push(`${path} changed from ${String(last)} to ${String(now)}`);
};

/** Every change that isn't only an addition. An empty list when everything that was there still is. */
export const brokenShapes = (last: unknown, now: unknown): readonly string[] => {
  const ctx: Ctx = { lastRoot: last, nowRoot: now, faults: [] };
  compare(ctx, last, now, '');
  return ctx.faults;
};
