import type { ActorKey, ActorToken, Caller, Millis } from '../../../protocol/src/index.ts';

/** An actor's name in a token and in an address. */
export const nameOf = (key: ActorKey): string => key.join('/');
/** `exp` is in seconds, as in every JWT. */
export const endOf = (token: ActorToken): Millis => token.exp * 1000;

/** True when this token is this person's own, for this actor, and still good. */
export const isTokenFor = (to: ActorKey, caller: Caller, token: ActorToken, now: Millis): boolean => {
  const isTheirs = caller.by.kind === 'person' && caller.by.id === token.sub && caller.onBehalfOf === token.sub;
  // `quota` belongs to no workspace, so nobody opens it.
  const isHere = to[0] !== 'quota' && to[1] === token.ws && caller.workspaceId === token.ws;
  return isTheirs && isHere && token.actors.includes(nameOf(to)) && now < endOf(token);
};
