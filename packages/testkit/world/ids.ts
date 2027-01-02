import type {
  AgentId,
  BaseId,
  ConnectionId,
  HandId,
  HelperId,
  TaskId,
  UserId,
  WorkspaceId,
} from '../../protocol/src/index.ts';

/** Readable on purpose: a test that fails names who and what. */
const idOf = (kind: string, name: string): string => `${kind}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
const firstName = (name: string): string => name.split(' ')[0] ?? name;

export const WORKSPACE = 'ws_lantern' as WorkspaceId;
export const MARCH_LAUNCH = 'agent_march_launch' as AgentId;
export const CUSTOMERS = 'base_customers' as BaseId;
export const LAUNCH_BASE = 'base_march_launch' as BaseId;
/** The one the shared example of an argument hash uses, so the badge card has the hash of contracts/protocol/README.md. */
export const GMAIL = '0196f1d2-7c3a-7e41-9b55-2f6a1c0d8e11' as ConnectionId;

/** A person's own agent, which has their lasting chat. */
export const agentId = (name: string): AgentId => idOf('agent', firstName(name)) as AgentId;
/** What isn't a helper's in Meera's log is this agent's. */
export const MEERA_CHAT = agentId('Meera');

export const userId = (name: string): UserId => idOf('user', firstName(name)) as UserId;
export const helperId = (name: string): HelperId => idOf('helper', name) as HelperId;
export const taskId = (name: string): TaskId => idOf('task', name) as TaskId;
export const handId = (name: string): HandId => idOf('hand', name) as HandId;
export const connectionId = (name: string): ConnectionId =>
  name === 'Gmail' ? GMAIL : (idOf('connection', name) as ConnectionId);
