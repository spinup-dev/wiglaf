import { z } from 'zod';
import { LANGUAGES, type Me, type WorkspaceId } from '../../protocol/src/index.ts';

const workspace = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.enum(['personal', 'team']),
  role: z.enum(['owner', 'admin', 'member', 'guest']),
});
const me = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string(),
  imageUrl: z.string().optional(),
  // A language that this version doesn't know yet. Its words would come in English too.
  language: z.enum(LANGUAGES).catch('en'),
  workspaces: z.array(workspace),
  mustAgree: z.array(z.object({ document: z.enum(['terms', 'privacy']), version: z.string(), url: z.string() })),
}) as unknown as z.ZodType<Me>;

/** What GET /me answered, or null when it isn't a person. */
export const readMe = (body: unknown): Me | null => me.safeParse(body).data ?? null;
export const isIn = ({ workspaces }: Me, ws: WorkspaceId): boolean => workspaces.some(({ id }) => id === ws);
/** The workspace that was open last, otherwise the first one. */
export const openingOf = (person: Me, last: WorkspaceId | undefined): WorkspaceId | undefined =>
  last !== undefined && isIn(person, last) ? last : person.workspaces[0]?.id;

/** What a screen gets when nobody is signed in any more, for the moment until it's gone. */
export const NOBODY: Me = { id: '' as Me['id'], name: '', email: '', language: 'en', workspaces: [], mustAgree: [] };
export const NOWHERE = '' as WorkspaceId;
