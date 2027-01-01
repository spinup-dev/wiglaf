// Samples of messages, and ways to spoil one. The compiler checks that no message and no field is left out.
import type { Id } from '../../../contracts/protocol/ids.ts';
import type { Schema, Side } from './built.ts';

export const AT = 1_741_926_720_000;
export const HASH = 'dd30d1b1eed69a6733fa8c3bfa6bff822b00be005d8c0da363800a43bbe324ad';
/** What has a row in Postgres has a UUIDv7. What lives inside one actor has a ULID. */
export const uuid = <K extends string>(n: number): Id<K> => `0196f1d2-7c3a-7e41-9b55-2f6a1c0d8e${n}` as Id<K>;
export const ulid = <K extends string>(n: number): Id<K> => `01JQ3M8Z5T00000000000000${n}` as Id<K>;

/** A lasting chat is 'main', and a temporary one has its own. */
export const chat = 'main' as Id<'channel'>;
export const temporaryChat = 'temp_01JQ3M8Z5T0000000000000023' as Id<'channel'>;
/** Made when the person presses, and kept across retries. */
export const PRESS = '00000000-0000-4000-8000-000000000001';

/** `unknown` in the type: anything may stand here, and nobody looks into it. */
const ANYTHING = new WeakSet<object>();
export const anything = (value: object): object => {
  ANYTHING.add(value);
  return value;
};
/** A Record in the type: its keys are data. So one more key isn't a field that nobody knows. */
const RECORDS = new WeakSet<object>();
export const record = <T extends object>(value: T): T => {
  RECORDS.add(value);
  return value;
};

type Optional<T> = { [K in keyof T]-?: Record<never, never> extends Pick<T, K> ? K : never }[keyof T];
/** First with only what has to be there. Then what may be left out, all of it. Then whole ones in any other form that the type allows. */
export type Sample<T> = [least: Omit<T, Optional<T>>, more: Required<Pick<T, Optional<T>>>, ...others: T[]];
export type SamplesOf<T extends { type: string }> = { [K in T['type']]: Sample<Extract<T, { type: K }>> };
const wholeOnes = ([least, more, ...others]: readonly object[]): object[] => [
  least ?? {},
  { ...least, ...more },
  ...others,
];

type Path = readonly (string | number)[];
type Place = { path: Path; value: unknown };
const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isOpen = (value: unknown): boolean => typeof value === 'object' && value !== null && ANYTHING.has(value);
const placesIn = (value: unknown, path: Path = []): Place[] => {
  if (isOpen(value)) return [];
  const inside = typeof value === 'object' && value !== null ? Object.entries(value) : [];
  return [{ path, value }, ...inside.flatMap(([key, one]) => placesIn(one, [...path, key]))];
};
/** A copy, as it comes out of the line, with one place changed. */
const withAt = (sample: unknown, path: Path, change: (old: unknown) => unknown): unknown => {
  const [key, ...rest] = path;
  if (key === undefined) return change(sample);
  const copy = structuredClone(sample) as Record<string, unknown>;
  copy[key] = withAt(copy[key], rest, change);
  return copy;
};

type Spoiled = { what: string; value: unknown };
/** Each field in turn with a value that no field of ours ever has: a strange object, or `true` where an object was. */
const changedOnes = (sample: object): Spoiled[] =>
  placesIn(sample)
    .filter(({ path }) => path.length > 0)
    .map(({ path, value }) => ({
      what: `${path.join('.')} changed`,
      value: withAt(sample, path, () => (isPlain(value) ? true : { planted: 1 })),
    }));
const shortOnes = (least: object): Spoiled[] =>
  Object.entries(least)
    .filter(([, value]) => !isOpen(value))
    .map(([key]) => ({
      what: `${key} missing`,
      value: Object.fromEntries(Object.entries(least).filter(([name]) => name !== key)),
    }));
/** One field too many, in each object of the message that has fields. */
const longOnes = (sample: object): Spoiled[] =>
  placesIn(sample)
    .filter(({ value }) => isPlain(value) && !RECORDS.has(value))
    .map(({ path }) => ({
      what: `a new field in ${path.join('.') || 'the message itself'}`,
      value: withAt(sample, path, (old) => ({ ...(old as object), notKnownYet: 'planted' })),
    }));

/** Is everything that was sent still there? What the reader doesn't know may stay or go. */
const holds = (found: unknown, sent: unknown): boolean => {
  if (typeof sent !== 'object' || sent === null) return Object.is(found, sent);
  if (typeof found !== 'object' || found === null || Array.isArray(found) !== Array.isArray(sent)) return false;
  return Object.entries(sent).every(([key, one]) => holds((found as Record<string, unknown>)[key], one));
};
/** The order of fields means nothing. */
const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sorted);
  if (!isPlain(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sorted(value[key])]),
  );
};
const overTheLine = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
const read = (schema: Schema, value: unknown) => schema.safeParse(overTheLine(value));

const tripFaults = (schema: Schema, one: object, text: string): string[] => {
  const { success, data } = read(schema, one);
  if (!success) return [`refuses ${text}`];
  return JSON.stringify(sorted(data)) === JSON.stringify(sorted(one)) ? [] : [`gives back something else for ${text}`];
};
const takes = (schema: Schema, spoiled: Spoiled[]): string[] =>
  spoiled.filter(({ value }) => read(schema, value).success).map(({ what }) => `takes ${what}`);
const stumbles = (schema: Schema, one: object): string[] =>
  longOnes(one)
    .filter(({ value }) => {
      const said = read(schema, value);
      return !(said.success && holds(said.data, one));
    })
    .map(({ what }) => `doesn't pass over ${what}`);

/** Everything that's wrong with a schema, measured on one kind of message. An empty list when it's right. */
export const schemaFaults = (schema: Schema, side: Side, sample: readonly object[]): string[] => {
  const short = takes(schema, shortOnes(sample[0] ?? {}));
  const others = wholeOnes(sample).flatMap((one) => {
    const text = JSON.stringify(one);
    const strange = side === 'server' ? takes(schema, longOnes(one)) : stumbles(schema, one);
    const inside = [...takes(schema, changedOnes(one)), ...strange].map((fault) => `${fault} in ${text}`);
    return [...tripFaults(schema, one, text), ...inside];
  });
  return [...short, ...others];
};
