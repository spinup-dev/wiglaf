import type { Result } from '@app/protocol';
import { z } from 'zod';
import { agreedSchema, noteSchema } from '../domain/note.ts';
import { done, refused } from '../domain/refusal.ts';

/** Better Auth looks where each of them leads, and lets through only our own pages. */
const pages = {
  callbackURL: z.string().max(500).optional(),
  newUserCallbackURL: z.string().max(500).optional(),
  errorCallbackURL: z.string().max(500).optional(),
};
export const linkBody = z.strictObject({ email: z.email().max(254).toLowerCase(), ...pages, metadata: noteSchema });
/** Nothing else of Better Auth's goes through, such as other rights at Google or a token that somebody brought along. */
export const providerBody = z.strictObject({
  provider: z.enum(['google', 'apple']),
  ...pages,
  additionalData: noteSchema,
});
export const invitationBody = z.strictObject({ answer: z.enum(['accept', 'decline']) });
export const agreementsBody = z.strictObject({ agreed: agreedSchema.min(1) });

/** Zod's own words quote what was sent, so only the names of the fields are told, and only to the log. */
export const readBody = async <T>(request: Request, schema: z.ZodType<T>): Promise<Result<T>> => {
  const body: unknown = await request.json().catch(() => undefined);
  const read = schema.safeParse(body);
  if (read.success) return done(read.data);
  const fields = read.error.issues.map(({ path }) => path.filter((part) => typeof part === 'string').join('.'));
  return refused('BAD_INPUT', `not as it should be: ${fields.join(', ') || 'the body'}`);
};
