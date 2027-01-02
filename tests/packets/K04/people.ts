// Who is there: two workspaces, four people and an API key. And the two doors that know them, Sessions and Access.
import {
  type ActorKey,
  type AgentId,
  type Caller,
  type Doors,
  type ErrorCode,
  type Ref,
  type Result,
  RIGHTS,
  type Right,
  type Role,
  type UserId,
  type WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

/** Saturday, January 2, 2027, one second before a full minute, so a limit that counts by the clock's own minutes shows. */
export const NOW = Date.UTC(2027, 0, 2, 3, 39, 59);

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const okVoid = (): Result<void> => ({ ok: true, value: undefined });
export const fail = <T = never>(code: ErrorCode, detail = `a detail for the log: ${code}`): Result<T> => ({
  ok: false,
  error: { code, detail },
});

/** A UUIDv7, as every row of Postgres has. */
const uuid = (n: number): string => `01940000-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const LANTERN = uuid(1) as WorkspaceId;
export const NORTHGATE = uuid(2) as WorkspaceId;
/** Nobody has made this one. */
export const NOWHERE = uuid(999) as WorkspaceId;
export const CHANNEL = uuid(30) as AgentId;

export type Name = 'meera' | 'kiran' | 'lina' | 'tomas';
interface Person {
  id: UserId;
  /** Their place in each workspace they're in, and their own agent there. */
  in: Readonly<Record<string, { role: Role; agent?: AgentId }>>;
}
/** Meera owns Lantern and is a member of Northgate. Kiran is a member of Lantern. Lina is a guest there. Tomas is only in Northgate. */
export const PEOPLE: Readonly<Record<Name, Person>> = {
  meera: {
    id: uuid(10) as UserId,
    in: {
      [LANTERN]: { role: 'owner', agent: uuid(20) as AgentId },
      [NORTHGATE]: { role: 'member', agent: uuid(21) as AgentId },
    },
  },
  kiran: { id: uuid(11) as UserId, in: { [LANTERN]: { role: 'member', agent: uuid(22) as AgentId } } },
  lina: { id: uuid(12) as UserId, in: { [LANTERN]: { role: 'guest' } } },
  tomas: { id: uuid(13) as UserId, in: { [NORTHGATE]: { role: 'owner', agent: uuid(23) as AgentId } } },
};
export const agentOf = (name: Name, ws: WorkspaceId = LANTERN): AgentId => {
  const agent = PEOPLE[name].in[ws]?.agent;
  if (!agent) throw new Error(`${name} has no agent there`);
  return agent;
};
export const personOf = (id: UserId): Name => {
  const found = (Object.keys(PEOPLE) as Name[]).find((name) => PEOPLE[name].id === id);
  if (!found) throw new Error(`Nobody is ${id}`);
  return found;
};

/** What a browser sends of a person who is signed in, and what a program sends that has Meera's key. */
export const asPerson = (name: Name): Record<string, string> => ({ cookie: `session=${name}` });
export const AS_KEY: Readonly<Record<string, string>> = { authorization: 'Bearer meeras-api-key' };

const whoAsks = (request: Request): { name: Name; via: Caller['via'] } | null => {
  if (request.headers.get('authorization') === AS_KEY.authorization) return { name: 'meera', via: 'api' };
  const session = /(?:^|;\s*)session=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  const name = (Object.keys(PEOPLE) as Name[]).find((one) => one === session);
  return name ? { name, via: 'web' } : null;
};
/** A workspace that isn't there and one that isn't theirs give the same. */
export const sessionsOf = (): Pick<Doors['sessions'], 'caller'> => ({
  caller: async (request, ws) => {
    const who = whoAsks(request);
    if (!who) return fail('NOT_SIGNED_IN');
    const { id, in: places } = PEOPLE[who.name];
    const workspaceId = ws ?? (Object.keys(places)[0] as WorkspaceId);
    const place = places[workspaceId];
    if (!place) return fail('NOT_FOUND');
    const { role } = place;
    return ok({ workspaceId, by: { kind: 'person', id }, onBehalfOf: id, role, via: who.via, traceId: 'trace-1' });
  },
});

const ownerOf = (agent: string): { ws: string; name: Name } | undefined =>
  (Object.keys(PEOPLE) as Name[])
    .flatMap((name) => Object.entries(PEOPLE[name].in).map(([ws, place]) => ({ ws, name, agent: place.agent })))
    .find((place) => place.agent === agent);
/** Is this actor one they may know of? Their own agent, and the channel of Lantern, where all three are. */
const isTheirs = (caller: Caller, key: ActorKey): boolean => {
  const [kind, ws, id] = key as readonly string[];
  if (ws !== caller.workspaceId || (kind !== 'agent' && kind !== 'room')) return false;
  if (id === CHANNEL) return ws === LANTERN;
  const owner = ownerOf(id ?? '');
  return owner !== undefined && owner.ws === ws && PEOPLE[owner.name].id === caller.onBehalfOf;
};
/** Ids that only the other workspace has begin with "northgate". */
const isHidden = (caller: Caller, on: Ref | ActorKey): boolean =>
  typeof on === 'string' ? /\/northgate[^/]*$/.test(on) : !isTheirs(caller, on);
const isChannel = (on: Ref | ActorKey | undefined): boolean => Array.isArray(on) && on[2] === CHANNEL;

/** The table of 5.1, and nothing kinder. "Members may add tools" is off. */
const mayBe = (caller: Caller, right: Right, on?: Ref | ActorKey): boolean => {
  const may = RIGHTS[right][caller.role];
  return may === 'their_channels' ? isChannel(on) : may !== 'no' && may !== 'if_allowed';
};
export const accessOf = (): Pick<Doors['access'], 'require'> => ({
  require: async (caller, right, on) => {
    if (on !== undefined && isHidden(caller, on)) return fail('NOT_FOUND');
    return mayBe(caller, right, on) ? okVoid() : fail('NOT_ALLOWED');
  },
});
export const ownAgentOf = async (caller: Caller): Promise<Result<AgentId>> => {
  const agent = PEOPLE[personOf(caller.onBehalfOf)].in[caller.workspaceId]?.agent;
  return agent ? ok(agent) : fail('NOT_FOUND');
};
