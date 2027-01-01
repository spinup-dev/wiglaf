type Json = Record<string, unknown>;
type Ctx = { defs: string[]; names: Set<string> };

const ROOTS = ['ClientCommand', 'ServerEvent', 'ScreenPart', 'GatewayMessage', 'CompanionMessage', 'ToExtension', 'FromExtension'];
const TAGS = ['type', 'part', 'kind'];
const KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'fn', 'for', 'if',
  'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'static', 'struct',
  'super', 'trait', 'true', 'false', 'type', 'unsafe', 'use', 'where', 'while', 'abstract', 'become', 'box', 'do',
  'final', 'macro', 'override', 'priv', 'try', 'typeof', 'unsized', 'virtual', 'yield',
]);

const isObj = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const pascal = (text: string): string => {
  const parts = text.replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const joined = parts.map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`).join('');
  if (!joined) return 'Empty';
  return /^[0-9]/.test(joined) ? `V${joined}` : joined;
};
const snake = (text: string): string => {
  const raw = text.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase();
  return raw.replace(/^_+|_+$/g, '') || 'field';
};
const ident = (text: string): string => (KEYWORDS.has(snake(text)) ? `r#${snake(text)}` : snake(text));
const escapeText = (text: string): string => text.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
const attr = (parts: string[]): string => `#[serde(${parts.join(', ')})]`;
const derive = '#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]';

const claim = (ctx: Ctx, wanted: string): string => {
  let name = wanted;
  let n = 1;
  while (ctx.names.has(name)) {
    n += 1;
    name = `${wanted}${n}`;
  }
  ctx.names.add(name);
  return name;
};

const flatten = (schema: Json): Json[] => {
  const nested = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(nested)) return nested.filter(isObj).flatMap(flatten);
  return [schema];
};

const wordEnum = (ctx: Ctx, wanted: string, words: string[]): string => {
  const name = claim(ctx, wanted);
  const used = new Set<string>();
  const variants = words.map((word) => {
    let variant = pascal(word);
    while (used.has(variant)) variant += 'X';
    used.add(variant);
    return `    ${attr([`rename = "${escapeText(word)}"`])}\n    ${variant},`;
  });
  ctx.defs.push(`${derive}\npub enum ${name} {\n${variants.join('\n')}\n}`);
  return name;
};

const tagOf = (variants: Json[]): string | undefined =>
  TAGS.find((tag) =>
    variants.every((variant) => isObj(variant.properties) && isObj(variant.properties[tag]) && typeof variant.properties[tag].const === 'string'),
  );

const constType = (schema: Json): string => {
  if (typeof schema.const === 'boolean') return 'bool';
  if (typeof schema.const === 'number') return 'f64';
  return 'String';
};

const SCALARS: Record<string, string> = {
  string: 'String', number: 'f64', integer: 'f64', boolean: 'bool', null: '()',
};

const kindType = (ctx: Ctx, schema: Json, wanted: string): string => {
  if (Array.isArray(schema.enum)) return wordEnum(ctx, wanted, schema.enum.map(String));
  if (schema.const !== undefined) return constType(schema);
  const scalar = SCALARS[String(schema.type)];
  if (scalar !== undefined) return scalar;
  if (schema.type === 'array') return arrayType(ctx, schema, wanted);
  const isObject = schema.type === 'object' || schema.properties !== undefined || schema.additionalProperties !== undefined;
  if (isObject) return objectType(ctx, schema, wanted);
  return 'serde_json::Value';
};

function typeOf(ctx: Ctx, schema: unknown, wanted: string): string {
  if (!isObj(schema)) return 'serde_json::Value';
  if (Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf)) return unionType(ctx, schema, wanted);
  return kindType(ctx, schema, wanted);
}

const arrayType = (ctx: Ctx, schema: Json, wanted: string): string => {
  if (Array.isArray(schema.prefixItems)) {
    const items = schema.prefixItems.filter(isObj).map((one, i) => typeOf(ctx, one, `${wanted}Item${i}`));
    return `(${items.join(', ')})`;
  }
  return `Vec<${typeOf(ctx, schema.items, `${wanted}Item`)}>`;
};

const recordType = (ctx: Ctx, schema: Json, wanted: string): string =>
  `std::collections::HashMap<String, ${typeOf(ctx, schema.additionalProperties, `${wanted}Value`)}>`;

type Field = { key: string; prop: unknown; required: boolean; wanted: string; indent: string };

const fieldText = (indent: string, key: string, ty: string): string => {
  const one = `${indent}pub ${ident(key)}: ${ty},`;
  const generic = /^([A-Za-z0-9_:]+)<(.+)>$/.exec(ty);
  if (one.length <= 100 || !generic) return one;
  return `${indent}pub ${ident(key)}: ${generic[1]}<\n${indent}    ${generic[2]},\n${indent}>,`;
};

const fieldLines = (ctx: Ctx, field: Field): string[] => {
  const base = typeOf(ctx, field.prop, field.wanted);
  const ty = field.required ? base : `Option<${base}>`;
  const attrs = [];
  if (snake(field.key) !== field.key) attrs.push(`rename = "${escapeText(field.key)}"`);
  if (!field.required) attrs.push('default', 'skip_serializing_if = "Option::is_none"');
  const oneLine = `${field.indent}${attr(attrs)}`;
  const wrapped = attrs.map((part, i) => `${field.indent}    ${part}${i < attrs.length - 1 ? ',' : ''}`).join('\n');
  const prefix = !attrs.length ? '' : oneLine.length > 84 ? `${field.indent}#[serde(\n${wrapped}\n${field.indent})]\n` : `${oneLine}\n`;
  return [`${prefix}${fieldText(field.indent, field.key, ty)}`];
};

const objectType = (ctx: Ctx, schema: Json, wanted: string): string => {
  if (!isObj(schema.properties)) return recordType(ctx, schema, wanted);
  const name = claim(ctx, wanted);
  const required = asArray(schema.required).map(String);
  const lines = Object.entries(schema.properties).flatMap(([key, prop]) =>
    fieldLines(ctx, {
      key, prop, required: required.includes(key), wanted: `${name}${pascal(key)}`, indent: '    ',
    }),
  );
  ctx.defs.push(`${derive}\npub struct ${name} {\n${lines.join('\n')}\n}`);
  return name;
};

const taggedEnum = (ctx: Ctx, wanted: string, tag: string, variants: Json[]): string => {
  const name = claim(ctx, wanted);
  const used = new Set<string>();
  const rows = variants.map((variant) => {
    const props = isObj(variant.properties) ? variant.properties : {};
    const tagSchema = isObj(props[tag]) ? props[tag] : {};
    const word = String(tagSchema.const ?? '');
    const others = Object.fromEntries(Object.entries(props).filter(([key]) => key !== tag));
    const required = asArray(variant.required).map(String).filter((key) => key !== tag);
    let variantName = pascal(word);
    while (used.has(variantName)) variantName += 'X';
    used.add(variantName);
    if (!Object.keys(others).length) return `    ${attr([`rename = "${escapeText(word)}"`])}\n    ${variantName},`;
    const structName = claim(ctx, `${name}${variantName}`);
    const fields = Object.entries(others).flatMap(([key, prop]) =>
      fieldLines(ctx, {
        key, prop, required: required.includes(key), wanted: `${structName}${pascal(key)}`, indent: '    ',
      }),
    );
    ctx.defs.push(`${derive}\npub struct ${structName} {\n${fields.join('\n')}\n}`);
    return `    ${attr([`rename = "${escapeText(word)}"`])}\n    ${variantName}(${structName}),`;
  });
  ctx.defs.push(`${derive}\n${attr([`tag = "${tag}"`])}\npub enum ${name} {\n${rows.join('\n')}\n}`);
  return name;
};

const untaggedEnum = (ctx: Ctx, wanted: string, variants: Json[]): string => {
  const name = claim(ctx, wanted);
  const rows = variants.map((variant, index) => {
    const inner = typeOf(ctx, variant, `${name}V${index}`);
    return `    V${index}(${inner}),`;
  });
  ctx.defs.push(`${derive}\n${attr(['untagged'])}\npub enum ${name} {\n${rows.join('\n')}\n}`);
  return name;
};

const unionType = (ctx: Ctx, schema: Json, wanted: string): string => {
  const variants = flatten(schema);
  const nullable = variants.find((variant) => variant.type === 'null');
  if (nullable && variants.length === 2) {
    const other = variants.find((variant) => variant !== nullable) ?? {};
    return `Option<${typeOf(ctx, other, wanted)}>`;
  }
  if (variants.every((variant) => typeof variant.const === 'string')) {
    return wordEnum(ctx, wanted, variants.map((variant) => String(variant.const)));
  }
  const tag = tagOf(variants);
  if (tag !== undefined) return taggedEnum(ctx, wanted, tag, variants);
  return untaggedEnum(ctx, wanted, variants);
};

/** Rust types for the seven wire shapes, made from the JSON Schema of today. */
export const rustTypes = (doc: unknown): string => {
  const side = isObj(doc) && isObj(doc.server) ? doc.server : {};
  const ctx: Ctx = { defs: [], names: new Set() };
  for (const root of ROOTS) {
    if (root in side) typeOf(ctx, side[root], root);
  }
  const header = '// Generated by pnpm gen from packages/protocol. Do not edit.\nuse serde::{Deserialize, Serialize};\n\n';
  return `${header}${ctx.defs.join('\n\n')}\n`;
};
