import type { ZodType } from 'zod';
import { z } from 'zod';

type Parsed = z.core.ParsePayload;

const KEY = '__proto__';

/** Sets a key as the object's own. A plain assignment to __proto__ would change its prototype instead. */
const setOwn = (on: object, key: string, value: unknown): void => {
  Object.defineProperty(on, key, { value, configurable: true, enumerable: true, writable: true });
};

/** Puts the value under __proto__ into what Zod made of the other keys, in the order they were sent. */
const withKey = (sent: object, rest: Parsed, own: Parsed): Parsed => {
  rest.issues.push(...z.core.util.prefixIssues(KEY, own.issues));
  const made = rest.value as Record<string, unknown>;
  setOwn(made, KEY, own.value);
  for (const key of Object.keys(sent)) {
    if (!Object.hasOwn(made, key)) continue;
    const value = made[key];
    delete made[key];
    setOwn(made, key, value);
  }
  return rest;
};

/** Zod's own record in everything, but for the one key that it passes over. Being a record, it converts to JSON Schema. */
const KeptRecord = z.core.$constructor<z.ZodRecord<z.ZodString, ZodType>>('KeptRecord', (inst, def) => {
  z.ZodRecord.init(inst, def);
  const parse = inst._zod.parse;
  inst._zod.parse = (payload, ctx) => {
    const sent: unknown = payload.value;
    const rest = parse(payload, ctx);
    if (!z.core.util.isPlainObject(sent) || !Object.hasOwn(sent, KEY)) return rest;
    const own = def.valueType._zod.run({ value: sent[KEY], issues: [] }, ctx);
    if (rest instanceof Promise || own instanceof Promise)
      return Promise.all([rest, own]).then(([others, mine]) => withKey(sent, others, mine));
    return withKey(sent, rest, own);
  };
});

/** A record with any string keys. JSON allows a key named __proto__, which z.record drops without looking at its value. */
export const record = <T = unknown>(value: ZodType<T> = z.unknown() as ZodType<T>): ZodType<Record<string, T>> =>
  new KeptRecord({ type: 'record', keyType: z.string(), valueType: value }) as unknown as ZodType<Record<string, T>>;
