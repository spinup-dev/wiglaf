// What the second look at the test kit needs in every file: a fresh fake, a suite, and a fake with one thing broken in it.
import type {
  AgentId,
  ApprovalId,
  ArtifactId,
  HandId,
  TaskId,
  UserId,
  WorkspaceId,
} from '../../../../contracts/protocol/ids.ts';
import type { Caller, Doors } from '../../../../contracts/protocol/services.ts';
import type { Task } from '../../../../contracts/protocol/work.ts';
import { findDoors, findFake, findSuite, openTestkit } from '../built.ts';

export const LANTERN = 'ws-lantern' as WorkspaceId;
export const KAVERI = 'ws-kaveri' as WorkspaceId;
export const MEERA = 'user-meera' as UserId;
export const LINA = 'user-lina' as UserId;
export const AGENT = 'agent-meera' as AgentId;
export const HAND = 'hand-1' as HandId;
export const SITE = 'art-site' as ArtifactId;
export const YES = 'approval-1' as ApprovalId;
export const MORNING = Date.UTC(2027, 0, 5, 3, 40);

const mod = await openTestkit();
export const fake = <T>(port: string): T => findFake(mod, port).make() as T;
export const doors = (): Doors => findDoors(mod)();
export const suiteOf = (port: string) => findSuite(mod, port);

/** The same fake with some of its functions changed. Everything else works as before. */
export const withChange = <T extends object>(real: T, change: Partial<T>): T =>
  new Proxy(real, {
    get: (target, key) => {
      if (Object.hasOwn(change, key)) return Reflect.get(change, key);
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

export const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

export const caller = (over: Partial<Caller> = {}): Caller => ({
  workspaceId: LANTERN,
  by: { kind: 'person', id: MEERA },
  onBehalfOf: MEERA,
  role: 'owner',
  via: 'web',
  traceId: 'trace-1',
  ...over,
});

export const task = (id: string): Task => ({
  id: id as TaskId,
  title: 'Compare three venues',
  status: 'working',
  startedBy: { kind: 'person', id: MEERA },
  steps: [],
  results: [],
  notes: [],
  spentUsd: 0,
  createdAt: MORNING,
  updatedAt: MORNING,
});
