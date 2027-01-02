// Small shared fakes: ids, the clock, policy gate, audit, approvals and callers.
// The stores (files, base, platform, search) live in stores.ts.
import type {
  Access,
  AgentId,
  Approval,
  ApprovalId,
  Audit,
  BaseId,
  Caller,
  Clock,
  ConnectionId,
  HelperId,
  IdSource,
  PolicyDecision,
  PolicyGate,
  PolicyInput,
  Ref,
  Right,
  TaskId,
  UserId,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';
import type { ApprovalSink } from './built.ts';

export const wsId = (v: string): WorkspaceId => v as WorkspaceId;
export const userId = (v: string): UserId => v as UserId;
export const agentId = (v: string): AgentId => v as AgentId;
export const helperId = (v: string): HelperId => v as HelperId;
export const taskId = (v: string): TaskId => v as TaskId;
export const baseId = (v: string): BaseId => v as BaseId;
export const connId = (v: string): ConnectionId => v as ConnectionId;
export const refOf = (block: string, type: string, id: string): Ref => `item://${block}/${type}/${id}` as Ref;

export const START_AT = Date.UTC(2027, 0, 5, 3, 40);

export const makeClock = (start: number = START_AT): Clock & { advance(ms: number): void } => {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
};

export const makeIds = (prefix = 'id'): IdSource => {
  let n = 0;
  return {
    next: () => {
      n += 1;
      return `${prefix}-${n}`;
    },
  };
};

export const makeAccess = (allow?: (caller: Caller, right: Right, on?: unknown) => boolean): Access => ({
  require: async (caller, right, on) =>
    !allow || allow(caller, right, on)
      ? { ok: true, value: undefined }
      : { ok: false, error: { code: 'NOT_ALLOWED', detail: `denied ${right}` } },
  shut: async () => undefined,
});

export type RecordedGate = PolicyGate & { readonly inputs: PolicyInput[] };

export const makeGate = (decide?: (input: PolicyInput) => PolicyDecision): RecordedGate => {
  const inputs: PolicyInput[] = [];
  return {
    inputs,
    decide: async (input) => {
      inputs.push(input);
      if (decide) return decide(input);
      if (input.risk === 'consequential') {
        return { kind: 'ask', reason: 'Needs your yes', standingAllowed: false };
      }
      return { kind: 'allow' };
    },
  };
};

export type AuditEntry = Parameters<Audit['append']>[0] & { seq: number };
export type RecordedAudit = Audit & { readonly entries: AuditEntry[] };

export const makeAudit = (): RecordedAudit => {
  const entries: AuditEntry[] = [];
  return {
    entries,
    append: async (line) => {
      const seq = entries.length + 1;
      entries.push({ ...line, seq });
      return seq;
    },
  };
};

export type RecordedApprovals = ApprovalSink & { readonly byId: Map<ApprovalId, Approval> };

export const makeApprovals = (): RecordedApprovals => {
  const byId = new Map<ApprovalId, Approval>();
  return {
    byId,
    put: async (approval) => {
      byId.set(approval.id, approval);
    },
    get: async (id) => byId.get(id),
  };
};

export const personCaller = (ws: WorkspaceId, id: UserId, via: Caller['via'] = 'web'): Caller => ({
  workspaceId: ws,
  by: { kind: 'person', id },
  onBehalfOf: id,
  role: 'owner',
  via,
  traceId: `trace-${id}-${via}`,
});

export const helperCaller = (ws: WorkspaceId, onBehalfOf: UserId, id: AgentId, helper: HelperId): Caller => ({
  workspaceId: ws,
  by: { kind: 'agent', id, helperId: helper },
  onBehalfOf,
  role: 'owner',
  via: 'turn',
  traceId: `trace-${helper}`,
});

export const apiCaller = (ws: WorkspaceId, id: UserId): Caller => personCaller(ws, id, 'api');
export const workflowCaller = (ws: WorkspaceId, id: UserId): Caller => personCaller(ws, id, 'workflow');
