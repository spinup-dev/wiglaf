/** Steps that run again and again. One row of `workflows` holds a Workflow, one of `workflow_runs` a WorkflowRun, and `workflow_steps` what each step did.
 *  Owner packets: K30 the engine, B31 the page. */
import type { ApprovalId, ConnectionId, HelperId, Millis, Ref, TaskId, Usd, UserId, WorkflowId, WorkflowRunId } from './ids.ts';
import type { Recipient } from './policy.ts';

type __ContractImports = "import type { ApprovalId, ConnectionId, HelperId, Millis, Ref, TaskId, Usd, UserId, WorkflowId, WorkflowRunId } from './ids.ts'; import type { Recipient } from './policy.ts';";

export type WorkflowTrigger =
  | { kind: 'time'; cron: string; timeZone: string; words: string }        // "Every Friday at 2"
  | { kind: 'event'; event: `${string}.${string}`; about?: Ref }           // 'records.changed'
  | { kind: 'press' };                                                     // only "Try it once" and "Run now"

/** What a step reads from an earlier one: '/late/rows'. The first part is the step's id. The engine fills it in, never a model. */
export type FromStep = { from: string };
/** Checked by code. "More than 30 days?" */
export interface WorkflowTest { of: FromStep; is: 'more' | 'less' | 'equal' | 'contains' | 'empty'; value?: string | number }

interface StepBase { id: string; title: string; line?: string; then: string | null }   // `then` is the next step's id. null: the end
export type WorkflowStep =
  | (StepBase & { kind: 'command'; command: `${string}.${string}`; args: Record<string, unknown> })   // any value in args may be a FromStep. No model
  | (StepBase & { kind: 'helper'; helperId: HelperId; instruction: string; howItSounds?: string; uses: readonly (Ref | ConnectionId)[]; forEach?: FromStep })
  | (StepBase & { kind: 'split'; test: WorkflowTest; otherwise: string | null })                     // `then` when it holds
  | (StepBase & { kind: 'ask'; act: { command: `${string}.${string}`; args: FromStep }; together: boolean; copies?: readonly Recipient[] })   // "Ask you before sending", "All of them on one card"
  | (StepBase & { kind: 'wait'; ms: number });

export interface Workflow {
  id: WorkflowId; title: string; version: number; owner: UserId;
  trigger: WorkflowTrigger; first: string; steps: readonly WorkflowStep[];
  enabled: boolean; capUsd: Usd;                                           // for one run
  timesRun: number; lastRunAt?: Millis; updatedAt: Millis;
}

/** 'needs_you' holds the run at an ask step, for as long as its card lasts. A run keeps the version it started with. */
export type WorkflowRunState = 'working' | 'needs_you' | 'done' | 'failed' | 'stopped';
export interface WorkflowRun {
  id: WorkflowRunId; workflowId: WorkflowId; version: number; state: WorkflowRunState;
  /** "Try it once". Every act that would leave is shown and not done. */
  trial: boolean;
  startedBy: WorkflowTrigger['kind']; taskId?: TaskId; spentUsd: Usd; startedAt: Millis; endedAt?: Millis;
}
/** The key of a step's row is the run, the step and `item`, so a restart never does one twice. */
export interface WorkflowStepRun {
  runId: WorkflowRunId; stepId: string; item: number;                      // which one of `forEach`. 0 when there's just one
  state: 'waiting' | 'working' | 'needs_you' | 'done' | 'skipped' | 'failed' | 'unclear';
  output?: unknown; wouldDo?: string; approvalId?: ApprovalId; startedAt?: Millis; endedAt?: Millis;
}
