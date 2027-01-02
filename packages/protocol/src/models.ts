import type { Result } from './errors.ts';
import type { Usd } from './ids.ts';
import type { PrivacyTier } from './policy.ts';

type __ContractImports = "import type { PrivacyTier } from './policy.ts'; import type { Result } from './errors.ts'; import type { Usd } from './ids.ts';";

/** 'voice' is speech to text and text to speech. Only packages/voice asks for it. */
export type TaskClass = 'frontier' | 'triage' | 'classify' | 'vision' | 'voice';
export type Capability = 'tools' | 'vision' | 'json' | 'ctx_256k' | 'audio';

export interface ModelCandidate {
  id: string; provider: string; model: string; noTrain: boolean;
  /** The person's own key, a key that's shared in the workspace, or ours. Only 'house' counts toward our limits. The others just show their cost. */
  paidBy: 'person' | 'team' | 'house'; capabilities: readonly Capability[];
  usdPerMillion: { input: number; cachedInput: number; output: number };
}
/** Everything the turn has read so far. The strictest one decides. One private source that hasn't said yes to it is always enough to block the free pool. */
export interface SourceRead {
  kind: 'connection' | 'artifact' | 'memory' | 'upload' | 'message' | 'record' | 'room' | 'computer'; id: string;
  tier: PrivacyTier;
  /** True only for a connection whose switch "Let free models read it" is on. */
  allowFree: boolean;
}

/** One message format between the prompt, the engine and the router. */
export type ModelMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string; pictures?: readonly { mime: string; data: string }[] }
  | { role: 'assistant'; content: string; toolCalls?: readonly { id: string; name: string; args: unknown }[] }
  | { role: 'tool'; toolCallId: string; content: string; outside: boolean };   // outside: it came from a mail, a page or someone else's server, and is marked as information
export interface ToolSchema { name: string; description: string; inputSchema: Record<string, unknown> }

export interface ModelRequest {
  taskClass: TaskClass; sources: readonly SourceRead[]; needs: readonly Capability[];
  messages: readonly ModelMessage[]; tools: readonly ToolSchema[]; stablePrefixHash: string;
  maxUsd: Usd; signal?: AbortSignal;
}
export interface ModelUse { input: number; cached: number; output: number }
export type ModelChunk =
  | { type: 'text'; delta: string }
  | { type: 'reasoning'; delta: string }
  | { type: 'tool_call'; id: string; name: string; args: unknown }
  | { type: 'restart'; keep: number }                        // the next model took over. Keep this many letters of the text, forget the rest and any tool call
  | { type: 'end'; usage: ModelUse; usd: Usd; model: string; paidBy: ModelCandidate['paidBy'] };

/** The router never touches the budget. The engine (K01) holds the money once for each model call, and settles at the 'end' chunk. */
export interface ModelRouter { stream(request: ModelRequest): Promise<Result<AsyncIterable<ModelChunk>>> }

/** What one model needs help with. Changed without touching the engine. */
export interface HarnessProfile {
  id: string; compactAt: number; planFirst: boolean; strictToolSchema: boolean; needsChecker: boolean; maxToolCalls: number;
}
