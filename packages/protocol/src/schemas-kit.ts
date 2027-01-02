import type { ZodObject, ZodRawShape, ZodType } from 'zod';
import { z } from 'zod';
import type { Id, Line, Ref } from './ids.ts';
import { record } from './schemas-record.ts';

export type Mode = 'server' | 'client';

/** One object shape in the chosen mode: strict on the server, stripping unknown fields on the client. */
export const o = <S extends ZodRawShape>(m: Mode, shape: S): ZodObject<S> =>
  (m === 'server' ? z.strictObject(shape) : z.object(shape)) as unknown as ZodObject<S>;

export const u = (parts: readonly ZodType[]): ZodType =>
  z.union(parts as unknown as readonly [ZodType, ...ZodType[]]);

export { record };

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
      with: record(
        u([
          z.string(),
          z.number(),
          o(m, { at: z.number() }),
          o(m, { amount: z.number(), currency: z.string() }),
        ]),
      ).optional(),
    }),
  ]) as unknown as ZodType<Line>;

/** A command that takes nothing. */
export const nothing = (m: Mode): ZodType => o(m, {});
/** A command that gives nothing. JSON drops a field that holds undefined, so a field of this may be missing. Zod converts no void to
 *  JSON Schema, so it's told here: `not: {}` fits no value, and the field is never filled. */
export const none = (): ZodType => {
  const empty = z.void();
  empty._zod.toJSONSchema = () => ({ not: {} });
  return empty.optional();
};
/** What something gave back. Where that's nothing, JSON has no field for it. */
export const given = (): ZodType => z.unknown().optional();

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
