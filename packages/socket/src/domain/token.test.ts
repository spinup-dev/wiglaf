import { expect, it } from 'vitest';
import type { ActorKey, ActorToken, AgentId, Caller, UserId, WorkspaceId } from '../../../protocol/src/index.ts';
import { endOf, isTokenFor, nameOf } from './token.ts';

const WS = 'ws-1' as WorkspaceId;
const OTHER_WS = 'ws-2' as WorkspaceId;
const MAYA = 'user-maya' as UserId;
const ARJUN = 'user-arjun' as UserId;
const TO: ActorKey = ['agent', WS, 'agent-1' as AgentId];
const CALLER: Caller = {
  workspaceId: WS,
  by: { kind: 'person', id: MAYA },
  onBehalfOf: MAYA,
  role: 'member',
  via: 'web',
  traceId: 'trace-1',
};
const everyName = [nameOf(TO), `agent/${OTHER_WS}/agent-1`, `quota/${WS}`];
const TOKEN: ActorToken = {
  sub: MAYA,
  ws: WS,
  role: 'member',
  actors: everyName,
  iat: 100,
  exp: 1000,
  jti: 'token-1' as ActorToken['jti'],
};

it('names an actor as its address does, and counts in milliseconds', () => {
  expect(nameOf(TO)).toBe('agent/ws-1/agent-1');
  expect(endOf(TOKEN)).toBe(1_000_000);
});

it('is good for its own person, actor and workspace, up to its end', () => {
  expect(isTokenFor(TO, CALLER, TOKEN, 999_999)).toBe(true);
  expect(isTokenFor(TO, CALLER, TOKEN, 1_000_000)).toBe(false);
  expect(isTokenFor(TO, CALLER, TOKEN, 1_000_001)).toBe(false);
});

// The token names all of these actors, so each one is refused for its own reason.
it.each<[string, ActorKey, Partial<Caller>, Partial<ActorToken>]>([
  ['an actor of another workspace', ['agent', OTHER_WS, 'agent-1' as AgentId], {}, {}],
  ['a limit that all customers share, whatever it is called', ['quota', WS], {}, {}],
  ['someone who came in through another workspace', TO, { workspaceId: OTHER_WS }, {}],
  ['a token of another workspace', TO, {}, { ws: OTHER_WS }],
  ['another person', TO, { by: { kind: 'person', id: ARJUN } }, {}],
  ['a person who acts for another', TO, { onBehalfOf: ARJUN }, {}],
  ['an agent, also one with the id of the person', TO, { by: { kind: 'agent', id: MAYA as string as AgentId } }, {}],
  ['a token that names no actor', TO, {}, { actors: [] }],
])('refuses %s', (_, to, caller, token) => {
  expect(isTokenFor(to, { ...CALLER, ...caller }, { ...TOKEN, ...token }, 0)).toBe(false);
});
