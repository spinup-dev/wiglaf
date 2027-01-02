// Made-up values for a schema: right ones, and ones with a fault. Always the same ones, from a number.
import { COMMANDS, type CommandId, schemas } from '../../../packages/protocol/src/index.ts';

export type Chance = () => number;
/** mulberry32: small, and the same row of numbers each time. */
export const chanceFrom = (seed: number): Chance => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const pick = <T>(chance: Chance, from: readonly T[]): T => from[Math.floor(chance() * from.length)] as T;

export interface Shape {
  type?: string | readonly string[];
  const?: unknown;
  enum?: readonly unknown[];
  anyOf?: readonly Shape[];
  properties?: Readonly<Record<string, Shape>>;
  required?: readonly string[];
  additionalProperties?: boolean | Shape;
  items?: boolean | Shape;
  prefixItems?: readonly Shape[];
  minItems?: number;
  pattern?: string;
}
const WORDS = ['badge', 'नमस्ते', 'a "quoted" line', '120', '', "Kiran's list", '<b>bold</b>', 'x'.repeat(300), '🏮'];
const NUMBERS = [0, 1, 7, 12.5, 1798861199000];
const REF = 'item://docs/doc/01940000-0000-7000-8000-000000000077';

const textFor = (shape: Shape & { minLength?: number }, chance: Chance): string => {
  if (shape.pattern?.startsWith('^item')) return REF;
  if (shape.pattern) return 'tasks.list';
  return pick(chance, WORDS) || (shape.minLength ? 'an-id' : '');
};
const objectFor = (shape: Shape, chance: Chance): Record<string, unknown> => {
  const made = Object.entries(shape.properties ?? {})
    .filter(([name]) => shape.required?.includes(name) || chance() < 0.5)
    .map(([name, inner]) => [name, name === 'limit' ? 10 : valueFor(inner, chance)]);
  const open = typeof shape.additionalProperties === 'object' ? shape.additionalProperties : null;
  return Object.fromEntries(open ? [...made, ['any name', valueFor(open, chance)]] : made);
};
const listFor = (shape: Shape, chance: Chance): unknown[] => {
  if (shape.prefixItems) return shape.prefixItems.map((inner) => valueFor(inner, chance));
  const inner = typeof shape.items === 'object' ? shape.items : {};
  return Array.from({ length: Math.max(shape.minItems ?? 0, Math.floor(chance() * 3)) }, () => valueFor(inner, chance));
};
const BY_TYPE: Readonly<Record<string, (shape: Shape, chance: Chance) => unknown>> = {
  string: textFor,
  number: (_, chance) => pick(chance, NUMBERS),
  boolean: (_, chance) => chance() < 0.5,
  null: () => null,
  array: listFor,
  object: objectFor,
};
/** A value that fits the shape. */
export const valueFor = (shape: Shape, chance: Chance): unknown => {
  if (shape.const !== undefined) return shape.const;
  if (shape.enum) return pick(chance, shape.enum);
  if (shape.anyOf) return valueFor(pick(chance, shape.anyOf), chance);
  const type = typeof shape.type === 'string' ? shape.type : pick(chance, shape.type ?? ['string']);
  const make = BY_TYPE[type];
  if (!make) throw new Error(`No sample for ${JSON.stringify(shape)}`);
  return make(shape, chance);
};

export const ALL_IDS = Object.keys(COMMANDS) as CommandId[];
const kept = new Map<string, Shape>();
/** The shape of what goes into a command, or comes out of it. A command that gives nothing has no shape: {}. */
export const shapeOf = (id: CommandId, side: 'input' | 'output'): Shape => {
  const name = `${id} ${side}`;
  const shape =
    kept.get(name) ?? (schemas.server.commands[id][side].toJSONSchema({ io: side, unrepresentable: 'any' }) as Shape);
  kept.set(name, shape);
  return shape;
};
export const givesNothing = (id: CommandId): boolean =>
  schemas.server.commands[id].output.safeParse(undefined).success &&
  !schemas.server.commands[id].output.safeParse('something').success;
export const inputFor = (id: CommandId, chance: Chance): unknown => valueFor(shapeOf(id, 'input'), chance);
export const outputFor = (id: CommandId, chance: Chance): unknown =>
  givesNothing(id) ? undefined : valueFor(shapeOf(id, 'output'), chance);

const WRONG: readonly unknown[] = [null, true, -1, 1e21, 'wrong', [], {}, [[[]]], { toString: 1 }, '\u0000', '../..'];
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same value with one thing wrong somewhere, or something more in it. It may still fit by luck: ask the schema. */
export const spoiled = (value: unknown, chance: Chance): unknown => {
  const names = isObject(value) ? Object.keys(value) : [];
  if (!isObject(value) || chance() < 0.1) return pick(chance, WRONG);
  const name = names.length ? pick(chance, names) : 'nobody knows this';
  const { [name]: taken, ...rest } = value;
  const ways = [
    () => ({ ...value, 'nobody knows this': 1 }),
    () => rest,
    () => ({ ...value, [name]: pick(chance, WRONG) }),
    () => ({ ...rest, [name]: spoiled(taken, chance) }),
  ];
  return pick(chance, ways)();
};
