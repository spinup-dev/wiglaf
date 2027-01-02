// Is an OpenAPI file what the contracts and SPEC.md say? Gives every difference in words. An empty list means none.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMANDS, type CommandId } from '../../../packages/protocol/src/index.ts';
import { HERE } from './built.ts';
import { ALL_IDS, givesNothing, type Shape, shapeOf } from './samples.ts';

type Json = Record<string, unknown>;
interface Operation {
  parameters?: { name?: string; in?: string; required?: boolean; $ref?: string }[];
  requestBody?: unknown;
  responses?: Record<string, unknown>;
}
export interface Document {
  openapi?: string;
  servers?: { url?: string }[];
  paths?: Record<string, Record<string, Operation>>;
}

// ---------------------------------------------------------------- what the spec says
export interface Row {
  method: string;
  path: string;
  answers: string[];
}
const COMMAND_PATH = '/workspaces/{}/commands/';
/** The table of 5.2, read from SPEC.md. `...` is the last whole address before it. The row "From G5" is left out. */
export const tableOf = (): { rows: Row[]; later: RegExp } => {
  const text = readFileSync(join(HERE, 'SPEC.md'), 'utf8');
  const [, table = ''] = /\| Method and path \| Does \| Answers \|\n\|[^\n]*\n((?:\|[^\n]*\n)+)/.exec(text) ?? [];
  let before = '';
  const rows = table.split('\n').flatMap((line): Row[] => {
    const [, asked = '', does = '', answers = ''] = line.split('|').map((cell) => cell.trim());
    if (!asked || does.startsWith('From G5')) return [];
    const [, methods = '', address = ''] = /^`([A-Z, ]+) (\S+)`$/.exec(asked) ?? [];
    const path = address.replace(/^\.{3}/, before).replaceAll(/:\w+/g, '{}');
    if (!address.startsWith('...')) before = /^.*\/agents\/\{\}/.exec(path)?.[0] ?? before;
    return methods.split(', ').map((method) => ({ method, path, answers: answers.match(/\b[1-5]\d\d\b/g) ?? [] }));
  });
  return { rows, later: /^\/(mcp|agui|scim\/v2\/.*)$/ };
};

// ---------------------------------------------------------------- what a file says
const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** Puts what a $ref names in its place. None of our shapes holds itself. */
const resolved = (value: unknown, doc: unknown, deep = 0): unknown => {
  if (deep > 60) throw new Error('A $ref goes round in a circle');
  if (Array.isArray(value)) return value.map((one) => resolved(one, doc, deep + 1));
  if (!isObject(value)) return value;
  if (typeof value.$ref !== 'string')
    return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, resolved(one, doc, deep + 1)]));
  if (!value.$ref.startsWith('#/')) return { 'a $ref that leads out of the file': value.$ref };
  const steps = value.$ref
    .slice(2)
    .split('/')
    .map((step) => step.replaceAll('~1', '/').replaceAll('~0', '~'));
  const found = steps.reduce<unknown>((at, step) => (isObject(at) ? at[step] : undefined), doc);
  return resolved(found, doc, deep + 1);
};

const WORDS_ONLY = new Set(['$schema', '$id', '$comment', 'title', 'description', 'examples', 'example', 'deprecated']);
const inOrder = (values: readonly unknown[]): unknown[] =>
  [...new Set(values.map((value) => JSON.stringify(value)))].sort().map((text) => JSON.parse(text) as unknown);
/** One word, a list of words, and a choice between such lists are three ways to write the same. */
const choices = (shape: Json): unknown[] => {
  if ('const' in shape) return [{ is: shape.const }];
  if (Array.isArray(shape.enum)) return shape.enum.map((is) => ({ is }));
  const many = shape.anyOf ?? shape.oneOf;
  if (Array.isArray(many)) return many.flatMap((one) => choices(isObject(one) ? one : {}));
  if (Array.isArray(shape.type)) return shape.type.flatMap((type) => choices({ ...shape, type }));
  return shape.type === 'null' ? [{ is: null }] : [fieldsOf(shape)];
};
const plainField = (name: string, value: unknown): unknown => {
  if (name === 'properties' && isObject(value))
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, plain(inner)]));
  if (name === 'required' && Array.isArray(value)) return [...value].sort();
  if (name === 'prefixItems' && Array.isArray(value)) return value.map(plain);
  return isObject(value) ? plain(value) : value;
};
/** An empty list of what's required, and that the names in JSON are words. */
const saysNothing = (name: string, value: unknown): boolean =>
  (name === 'required' && Array.isArray(value) && !value.length) ||
  (name === 'propertyNames' && isSame(value, { type: 'string' }));
const fieldsOf = (shape: Json): Json =>
  Object.fromEntries(
    Object.entries(shape)
      .filter(([name, value]) => !WORDS_ONLY.has(name) && !saysNothing(name, value))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, value]) => [name, plainField(name, value)]),
  );
/** A shape without its words and its order, so that two ways to write one shape are the same. */
const plain = (shape: unknown): unknown => (isObject(shape) ? { oneOf: inOrder(choices(shape)) } : shape);
/** An answer may say that more fields can come: a client passes over them. */
const open = (shape: unknown): unknown => {
  if (Array.isArray(shape)) return shape.map(open);
  if (!isObject(shape)) return shape;
  const isLoose = typeof shape.additionalProperties === 'boolean';
  return Object.fromEntries(
    Object.entries(shape)
      .filter(([name]) => !(isLoose && name === 'additionalProperties'))
      .map(([name, value]) => [name, open(value)]),
  );
};
const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const jsonOf = (holder: unknown): Shape | undefined => {
  const content = isObject(holder) && isObject(holder.content) ? holder.content['application/json'] : undefined;
  return isObject(content) ? (content.schema as Shape) : undefined;
};
const inputFaults = (id: CommandId, operation: Operation): string[] => {
  const body = jsonOf(operation.requestBody);
  const input = body?.properties?.input;
  if (!input) return [`${id} doesn't say what goes in`];
  return [
    ...(isSame(plain(input), plain(shapeOf(id, 'input'))) ? [] : [`${id} takes something else than its schema`]),
    ...(body.required?.includes('input') ? [] : [`${id} can do without an input`]),
    ...(body.additionalProperties === false ? [] : [`${id} takes unknown fields beside its input`]),
  ];
};
/** Nothing comes out: there's no `output`, or one that can only be null. */
const isEmpty = (body: Shape | undefined): boolean => {
  if (!body) return true;
  const { output } = body.properties ?? {};
  if (!output) return !body.required?.includes('output');
  return isSame(plain(output), plain({ type: 'null' }));
};
/** What a plugin's tool gives, nobody knows before. */
const isAnything = (shape: Shape): boolean => Object.keys(shape).every((name) => WORDS_ONLY.has(name));
const outputFaults = (id: CommandId, operation: Operation): string[] => {
  if (!operation.responses?.['200']) return [`${id} has no 200`];
  const body = jsonOf(operation.responses['200']);
  if (givesNothing(id)) return isEmpty(body) ? [] : [`${id} gives nothing, and the file says it gives something`];
  const output = body?.properties?.output;
  if (!output) return [`${id} doesn't say what comes out`];
  return [
    ...(isSame(open(plain(output)), open(plain(shapeOf(id, 'output'))))
      ? []
      : [`${id} gives something else than its schema`]),
    ...(body.required?.includes('output') || isAnything(shapeOf(id, 'output'))
      ? []
      : [`${id} can leave out its output`]),
  ];
};
const keyFaults = (name: string, operation: Operation): string[] => {
  const key = operation.parameters?.find((one) => one.in === 'header' && one.name?.toLowerCase() === 'idempotency-key');
  return key?.required ? [] : [`${name} doesn't ask for an Idempotency-Key`];
};
const cardFaults = (id: CommandId, operation: Operation): string[] => {
  const card = jsonOf(operation.responses?.['202']);
  return card?.properties?.approvalId && card.required?.includes('approvalId')
    ? []
    : [`${id} doesn't say that a card comes first`];
};
const commandFaults = (id: CommandId, operation: Operation | undefined): string[] => {
  if (!operation) return [`${id} isn't in it`];
  const { risk } = COMMANDS[id];
  return [
    ...inputFaults(id, operation),
    ...outputFaults(id, operation),
    ...(risk === 'read' ? [] : keyFaults(id, operation)),
    ...(risk === 'consequential' ? cardFaults(id, operation) : []),
  ];
};

/** By method and address, from /api/v1 on, with {} for each name in the address. */
const operationsOf = (doc: Document): Map<string, Operation> => {
  const before = (doc.servers?.[0]?.url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
  const found = Object.entries(doc.paths ?? {}).flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([method]) => /^(get|put|post|delete|patch)$/.test(method))
      .map(([method, operation]): [string, Operation] => {
        const whole = `${before}${path}`.replace(/^\/api\/v1/, '').replaceAll(/\{[^}]*\}/g, '{}');
        return [`${method.toUpperCase()} ${whole}`, operation];
      }),
  );
  return new Map(found);
};
const isCommandRow = ({ path }: Row): boolean => path === `${COMMAND_PATH}{}`;
const rowFaults = ({ method, path, answers }: Row, all: Map<string, Operation>): string[] => {
  const operation = all.get(`${method} ${path}`);
  if (!operation) return [`${method} ${path} isn't in it`];
  // 409 stands in the row of GET and PUT together, and only saving can meet someone else's change.
  const isMissing = (status: string): boolean =>
    !operation.responses?.[status] && !(method === 'GET' && status === '409');
  return answers.filter(isMissing).map((status) => `${method} ${path} doesn't say that it can answer ${status}`);
};
export const openApiFaults = (raw: Document): string[] => {
  const doc = resolved(raw, raw) as Document;
  const { rows, later } = tableOf();
  const all = operationsOf(doc);
  const known = new Set([
    ...rows.filter((row) => !isCommandRow(row)).map(({ method, path }) => `${method} ${path}`),
    ...ALL_IDS.map((id) => `POST ${COMMAND_PATH}${id}`),
  ]);
  const extra = [...all.keys()].filter((name) => !known.has(name) && !later.test(name.split(' ')[1] ?? ''));
  return [
    ...(doc.openapi?.startsWith('3.1') ? [] : ["It isn't OpenAPI 3.1"]),
    ...rows.filter((row) => !isCommandRow(row)).flatMap((row) => rowFaults(row, all)),
    ...ALL_IDS.flatMap((id) => commandFaults(id, all.get(`POST ${COMMAND_PATH}${id}`))),
    ...extra.map((name) => `${name} is in it, and neither the table nor the contracts know it`),
  ];
};
