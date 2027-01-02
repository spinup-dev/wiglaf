import type { ZodObject, ZodRawShape, ZodType } from 'zod';
import { z } from 'zod';
import type { Id, Line, Ref } from './ids.ts';

export type Mode = 'server' | 'client';

/** One object shape in the chosen mode: strict on the server, stripping unknown fields on the client. */
export const o = <S extends ZodRawShape>(m: Mode, shape: S): ZodObject<S> =>
  (m === 'server' ? z.strictObject(shape) : z.object(shape)) as unknown as ZodObject<S>;

export const u = (parts: readonly ZodType[]): ZodType =>
  z.union(parts as unknown as readonly [ZodType, ...ZodType[]]);

const recordSchemas = new WeakMap<object, unknown>();

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A record with any string keys, kept exactly as they came: JSON allows a key named __proto__, which z.record drops. */
export const record = (): ZodType<Record<string, unknown>> => {
  const schema = z.custom<Record<string, unknown>>(isPlainRecord);
  recordSchemas.set(schema, { type: 'object', propertyNames: { type: 'string' }, additionalProperties: {} });
  return schema;
};

/** The JSON Schema of an open record from `record()`, which a custom schema cannot describe itself. */
export const recordSchemaOf = (schema: unknown): unknown =>
  typeof schema === 'object' && schema !== null ? recordSchemas.get(schema) : undefined;

export const id = <K extends string>(): ZodType<Id<K>> =>
  z.string().min(1) as unknown as ZodType<Id<K>>;

export const ref = (): ZodType<Ref> =>
  z.string().regex(/^item:\/\/[^/]+\/[^/]+\/[^/]+$/) as unknown as ZodType<Ref>;

export const commandName = (): ZodType<`${string}.${string}`> =>
  z.string().regex(/^[^.]+\.[^.]+$/) as unknown as ZodType<`${string}.${string}`>;

export const line = (m: Mode): ZodType<Line> =>
  u([
    z.string(),
    o(m, {
      say: z.string(),
      with: z
        .record(
          z.string(),
          u([
            z.string(),
            z.number(),
            o(m, { at: z.number() }),
            o(m, { amount: z.number(), currency: z.string() }),
          ]),
        )
        .optional(),
    }),
  ]) as unknown as ZodType<Line>;

/** A command that takes or gives nothing. */
export const nothing = (m: Mode): ZodType => o(m, {});
export const none = (): ZodType => z.void();

const shapeOf = (s: ZodType): ZodRawShape => (s as unknown as { shape: ZodRawShape }).shape;

export const omitSchema = (m: Mode, s: ZodType, keys: readonly string[]): ZodType => {
  const kept = Object.entries(shapeOf(s)).filter(([key]) => !keys.includes(key));
  return o(m, Object.fromEntries(kept));
};

export const pickSchema = (m: Mode, s: ZodType, keys: readonly string[]): ZodType => {
  const shape = shapeOf(s);
  return o(m, Object.fromEntries(keys.flatMap((key) => (shape[key] ? [[key, shape[key]]] : []))));
};

export const partialSchema = (m: Mode, s: ZodType): ZodType =>
  o(m, Object.fromEntries(Object.entries(shapeOf(s)).map(([key, value]) => [key, (value as ZodType).optional()])));

export const pageSchema = (m: Mode, item: ZodType): ZodType =>
  o(m, { rows: z.array(item), cursor: z.string().optional() });

/** Two shapes of one object are merged, so a strict object doesn't refuse the other half's fields. */
export const andSchema = (m: Mode, parts: readonly ZodType[]): ZodType => {
  const [first, ...rest] = parts;
  if (!first) return o(m, {});
  const shapes = parts.map((part) => (part as unknown as { shape?: ZodRawShape }).shape);
  if (shapes.every((shape) => shape !== undefined)) return o(m, Object.assign({}, ...shapes));
  return rest.reduce<ZodType>((left, right) => z.intersection(left, right), first);
};
