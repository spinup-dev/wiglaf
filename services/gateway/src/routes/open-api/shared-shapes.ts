// A shape that stands in the OpenAPI file again and again is written once, and pointed to. Without this the file is twice as long.
import { sha256 } from '../../middleware/kept.ts';

type Json = Readonly<Record<string, unknown>>;
/** Shorter ones are as quick to read where they stand as a name is. */
const WORTH_A_NAME = 200;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isShape = (value: Json): boolean => 'anyOf' in value || (value.type === 'object' && 'properties' in value);
/** The same shape has the same name for as long as it doesn't change, whatever is added around it. */
const nameOf = (text: string): string => `Shape_${sha256(text).slice(0, 8)}`;

const inside = (value: unknown, each: (inner: unknown) => unknown): unknown => {
  if (Array.isArray(value)) return value.map(each);
  return isObject(value) ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, each(one)])) : value;
};

const repeatedIn = (root: unknown): ReadonlySet<string> => {
  const seen = new Set<string>();
  const again = new Set<string>();
  const look = (value: unknown): unknown => {
    const text = isObject(value) && isShape(value) ? JSON.stringify(value) : '';
    if (text.length >= WORTH_A_NAME) (seen.has(text) ? again : seen).add(text);
    return inside(value, look);
  };
  look(root);
  return again;
};

/** The same paths with pointers in them, and what they point to. */
export const shared = (paths: Json): { paths: unknown; schemas: Json } => {
  const again = repeatedIn(paths);
  const schemas: Record<string, unknown> = {};
  const pointed = (value: unknown): unknown => {
    const text = isObject(value) && isShape(value) ? JSON.stringify(value) : '';
    if (!again.has(text)) return inside(value, pointed);
    const name = nameOf(text);
    schemas[name] ??= inside(value, pointed);
    return { $ref: `#/components/schemas/${name}` };
  };
  return { paths: inside(paths, pointed), schemas };
};
