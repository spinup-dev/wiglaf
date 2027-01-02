import { z } from 'zod';

const FALLBACK_ZONE = 'UTC';
// A name such as Asia/Kolkata. An offset such as +05:30 is none: Postgres reads its sign the other way round.
const ZONE = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/;

const isZone = (name: string): boolean => {
  if (!ZONE.test(name)) return false;
  try {
    return Boolean(new Intl.DateTimeFormat(undefined, { timeZone: name }));
  } catch {
    return false;
  }
};

export const agreedSchema = z
  .array(z.strictObject({ document: z.enum(['terms', 'privacy']), version: z.string().min(1).max(40) }))
  .max(10);

/**
 * What a browser tells about itself before it signs up. It may leave things out, and hears nothing about that:
 * a word about a missing yes would only make sense for a new address, and so tell which ones are new.
 */
export const noteSchema = z.strictObject({
  agreed: agreedSchema.default([]),
  timeZone: z
    .string()
    .max(64)
    .default(FALLBACK_ZONE)
    .transform((name) => (isZone(name) ? name : FALLBACK_ZONE)),
  /** As it's sent: the token of /join/:token. From then on only its hash. */
  invitation: z.string().min(1).max(200).optional(),
});
export type Note = z.infer<typeof noteSchema>;
