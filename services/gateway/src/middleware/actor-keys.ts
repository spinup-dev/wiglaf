// The address of an actor, as it comes in: a list in a command, and joined with '/' in a token.
import type { ActorKey, Caller } from '@app/protocol';
import { z } from 'zod';

const id = z.string().regex(/^[\w-]{1,64}$/);
/** `quota` isn't among them: a provider's limit belongs to no workspace, and nobody reaches it from outside. */
export const actorKey = z.tuple([z.enum(['agent', 'room', 'base', 'doc', 'hand', 'live', 'appdb']), id, id]);

export const keyFrom = (parts: readonly unknown[]): ActorKey | null => {
  const fits = actorKey.safeParse(parts);
  return fits.success ? (fits.data as unknown as ActorKey) : null;
};
export const isInWorkspace = (key: ActorKey, caller: Caller): boolean => key[1] === caller.workspaceId;
