import type { Result } from './errors.ts';
import type { AgentId, HandId, Millis, Usd, WorkspaceId } from './ids.ts';

type __ContractImports = "import type { AgentId, HandId, Millis, Usd, WorkspaceId } from './ids.ts'; import type { Result } from './errors.ts';";

export type SandboxTier = 0 | 1 | 2 | 3;
export type BrowserTier = 1 | 2 | 3;
export type HandState = 'starting' | 'running' | 'stopped' | 'destroyed';
/** One word for each thing that can be rented or lent. Browser level 1 is a plain fetch, so it has no row. */
export type HandKind = 'sandbox_t1' | 'sandbox_t2' | 'sandbox_t3' | 'browser_t2' | 'browser_t3' | 'companion_local';

/** The epoch goes with every call. A helper with an old one is refused, so two can't drive one computer.
 *  A lease exists only once the machine has an address: while the state is 'starting' nobody can hold one. */
export interface Lease { handId: HandId; epoch: number; externalId: string }

export interface ExecResult { exitCode: number; stdout: string; stderr: string; spilledTo?: string; stoppedBy?: 'timeout' | 'signal' | 'memory' }
export interface MachineSize { cores: number; memoryBytes: number; diskBytes: number }
export interface MachineLoad { cpuShare: number; memoryBytes: number; diskBytes: number; at: Millis }

/** One picture of a screen. `data` is WebP in base64, at most 120 KB. With `box`, only that part changed. */
export interface ScreenPicture { n: number; at: Millis; width: number; height: number; data: string; box?: readonly [x: number, y: number, width: number, height: number]; pointer?: { x: number; y: number } }
/** What a person's keys and mouse do while they have control. Places are 0 to 1, so the size of the window doesn't matter. */
export type HandInput =
  | { kind: 'move'; x: number; y: number }
  | { kind: 'button'; x: number; y: number; button: 'left' | 'right' | 'middle'; down: boolean }
  | { kind: 'scroll'; x: number; y: number; dx: number; dy: number }
  | { kind: 'key'; key: string; down: boolean }              // names of the web's KeyboardEvent.key
  | { kind: 'text'; text: string };                          // typing on a phone, and paste

export interface SandboxDriver {
  readonly id: string;                                       // 'zeish' | 'quick' | 'companion' | 'fake'
  /** The hand's id is the key: the same one twice gives the same machine. The network rules are on before this answers. */
  provision(spec: { handId: HandId; workspaceId: WorkspaceId; agentId: AgentId; tier: SandboxTier; egress: readonly string[]; size?: MachineSize; fromSnapshot?: string; env?: Readonly<Record<string, string>> }): Promise<Result<{ externalId: string; volumeId?: string; image?: string }>>;   // env: only values a person marked as fine to have in the computer
  start(lease: Lease): Promise<Result<void>>;
  exec(lease: Lease, command: string, opts: { timeoutMs: number; idempotencyKey: string; maxBytes?: number; signal?: AbortSignal; onOutput?: (chunk: string) => void }): Promise<Result<ExecResult>>;
  list(lease: Lease, path: string): Promise<Result<readonly { path: string; kind: 'file' | 'folder' | 'link'; bytes: number }[]>>;
  read(lease: Lease, path: string): Promise<Result<{ body: Uint8Array; hash: string }>>;
  write(lease: Lease, path: string, body: Uint8Array, baseHash?: string): Promise<Result<{ hash: string }>>;
  remove(lease: Lease, path: string): Promise<Result<void>>;
  load(lease: Lease): Promise<Result<MachineLoad>>;
  snapshot(lease: Lease): Promise<Result<{ snapshotId: string }>>;
  clone?(snapshotId: string, count: number): Promise<Result<{ externalId: string }[]>>;
  /** Left out by a driver whose machines have no screen. Pictures come only while someone asks for the next one. */
  watch?(lease: Lease, opts: { maxPerSecond: number; maxWidth: number; signal: AbortSignal }): AsyncIterable<ScreenPicture>;
  input?(lease: Lease, input: HandInput): Promise<Result<void>>;
  stop(lease: Lease): Promise<Result<void>>;                  // frees the machine, keeps the disk
  destroy(lease: Lease): Promise<Result<void>>;
  /** Every machine the provider knows, also those without a row here. The sweep compares the two. */
  machines(): Promise<Result<readonly { externalId: string; handId: HandId | null; state: HandState; startedAt: Millis; usd?: Usd }[]>>;
}

export type PageTarget = { selector: string } | { x: number; y: number };
export interface BrowserDriver {
  readonly id: string;                                       // 'fetch' | 'browser_run' | 'browser_use' | 'kernel' | 'steel' | 'extension' | 'fake'
  readonly can: { click: boolean; signIn: boolean; watch: boolean };   // a plain fetch can do none of them
  open(lease: Lease, url: string): Promise<Result<{ title: string; finalUrl: string }>>;
  text(lease: Lease): Promise<Result<{ text: string; untrusted: true }>>;
  screenshot(lease: Lease): Promise<Result<{ fileKey: string; width: number; height: number }>>;
  click(lease: Lease, target: PageTarget): Promise<Result<void>>;
  type(lease: Lease, text: string, opts?: { into?: PageTarget; sensitive?: boolean }): Promise<Result<void>>;
  press(lease: Lease, key: string): Promise<Result<void>>;
  scroll(lease: Lease, by: { dx: number; dy: number }): Promise<Result<void>>;
  back(lease: Lease): Promise<Result<void>>;
  /** What a browser asks of a person. The helper stops there and the task asks. */
  blockedBy(lease: Lease): Promise<Result<'captcha' | 'login' | '2fa' | 'payment' | null>>;
  /** Passwords, cards and codes are covered before a picture leaves the browser. */
  watch?(lease: Lease, opts: { maxPerSecond: number; maxWidth: number; signal: AbortSignal }): AsyncIterable<ScreenPicture>;
  input?(lease: Lease, input: HandInput): Promise<Result<void>>;
  /** For a provider that serves its own live page. Works once, for a minute, and only the gateway opens it. */
  liveView?(lease: Lease): Promise<Result<{ url: string; expiresAt: Millis }>>;
  stop(lease: Lease): Promise<Result<void>>;
}
