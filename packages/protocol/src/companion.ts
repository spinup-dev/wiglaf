/** The line between the companion on a person's computer and the gateway. TypeScript writes it on one end and Rust reads it on the other.
 *  Owner packets: D02 the program and the gateway's end, D03 models, D04 the screen, D06 the driver, C06 iMessage.
 *
 *  The companion opens the line, a WebSocket to /companion, and there's no way in. Pairing first: it makes an Ed25519 key pair, sends `pair`, and both sides
 *  show the same 6 letters. The person presses yes in Settings. From then on each message is signed, and one with a wrong signature, an old `seq`
 *  or a time more than 60 seconds off closes the line. */

import type { HandInput, MachineLoad, ScreenPicture } from './compute.ts';
import type { ErrorCode } from './errors.ts';
import type { DeviceId, HandId, Millis, Sha256, WorkspaceId } from './ids.ts';

type __ContractImports = "import type { DeviceId, HandId, Millis, Sha256, WorkspaceId } from './ids.ts'; import type { ErrorCode } from './errors.ts'; import type { HandInput, MachineLoad, ScreenPicture } from './compute.ts';";

export const COMPANION_VERSION = 1;

/** `sig` is Ed25519 over utf8(canonicalize([v, id, seq, at, body])), in base64. canonicalize is RFC 8785, the same as for the argument hash.
 *  `seq` counts up by one on each side and starts at 1 on each connection. An answer carries the `id` of its question in `re`. */
export interface Envelope<B> { v: typeof COMPANION_VERSION; id: string; re?: string; seq: number; at: Millis; body: B; sig: string }

/** What the person allowed, on that computer. The gateway can only ask for less. */
export interface Allowed { folders: readonly string[]; models: boolean; screen: boolean; apps: readonly string[]; messages: boolean }

export type FromGateway =
  | { type: 'welcome'; deviceId: DeviceId; workspaceId: WorkspaceId; handId: HandId; serverKey: string; newest: { version: string; url: string; sha256: Sha256; sig: string } | null }
  | { type: 'pair_code'; code: string; expiresAt: Millis }
  | { type: 'exec'; epoch: number; line: string; folder: string; timeoutMs: number; maxBytes: number; idempotencyKey: string }   // the same key twice runs once
  | { type: 'exec_stop'; execId: string }
  | { type: 'list'; epoch: number; path: string }
  | { type: 'read'; epoch: number; path: string }
  | { type: 'write'; epoch: number; path: string; data: string; baseHash?: Sha256 }                                                // base64, 8 MB a message
  | { type: 'remove'; epoch: number; path: string; yes: Yes }
  | { type: 'decided'; approvalNeeded: string; yes: Yes | null }                                                                    // null: the person said no
  | { type: 'model'; model: string; messages: readonly unknown[]; tools: readonly unknown[]; maxTokens: number }
  | { type: 'model_stop'; modelId: string }
  | { type: 'screen_watch'; epoch: number; on: boolean; maxPerSecond: number; maxWidth: number }
  | { type: 'screen_input'; epoch: number; input: readonly HandInput[] }
  | { type: 'message_send'; to: string; text: string; yes: Yes; idempotencyKey: string }                                            // iMessage
  | { type: 'bye'; why: 'turned_off' | 'unpaired' | 'replaced' };

/** The proof of a yes: the companion checks that the hash fits what it's about to do, and that `sig` is the server's. */
export interface Yes { approvalId: string; argsHash: Sha256; expiresAt: Millis; sig: string }

export type FromCompanion =
  | { type: 'hello'; deviceId: DeviceId; program: string; system: 'mac' | 'windows' | 'linux'; systemVersion: string; name: string; allowed: Allowed }
  | { type: 'pair'; publicKey: string; name: string; system: 'mac' | 'windows' | 'linux' }
  | { type: 'allowed_changed'; allowed: Allowed }
  | { type: 'exec_output'; n: number; from: 'stdout' | 'stderr'; text: string }
  | { type: 'exec_done'; exitCode: number; cut: boolean; stoppedBy?: 'timeout' | 'signal' | 'memory' }
  | { type: 'listed'; items: readonly { path: string; kind: 'file' | 'folder' | 'link'; bytes: number }[] }
  | { type: 'file'; path: string; data: string; hash: Sha256; more: boolean }
  | { type: 'written'; hash: Sha256 }
  | { type: 'approval_needed'; act: 'delete' | 'overwrite' | 'run'; paths: readonly string[]; line: string; argsHash: Sha256 }      // deleting a local file always asks, also inside `rm` or `git clean`
  | { type: 'models'; found: readonly { from: 'ollama' | 'lm_studio' | 'mlx'; model: string; contextTokens: number; can: readonly string[] }[] }
  | { type: 'model_chunk'; text?: string; toolCall?: { id: string; name: string; args: unknown }; done?: { input: number; output: number } }
  | { type: 'screen_picture'; picture: ScreenPicture; app: string }                                                                 // never of an app that isn't on the list
  | { type: 'screen_stopped'; by: 'person' | 'app_not_allowed' }                                                                    // Esc three times
  | { type: 'load'; load: MachineLoad }
  | { type: 'message_in'; from: string; thread: string; group: boolean; text: string; externalId: string }
  | { type: 'message_sent'; externalId: string }
  | { type: 'error'; code: ErrorCode; detail: string };

/** The Chrome extension uses the same line and the same envelope, with an HMAC-SHA-256 of its own token as `sig`. It's a browser driver ('extension') for one tab at a time. */
export type ToExtension =
  | { type: 'tab_call'; epoch: number; op: 'open' | 'text' | 'screenshot' | 'click' | 'type' | 'press' | 'scroll' | 'back'; args: Record<string, unknown> }
  | { type: 'bye'; why: 'turned_off' | 'unpaired' | 'replaced' };
export type FromExtension =
  | { type: 'hello'; deviceId: DeviceId; program: string; name: string }
  | { type: 'tab_lent'; title: string; url: string }                         // the person pressed it. Only this tab, until tab_back
  | { type: 'tab_back'; by: 'person' | 'closed' }
  | { type: 'tab_answer'; value: unknown; covered: number }                  // how many passwords, cards and codes were covered up first
  | { type: 'error'; code: ErrorCode; detail: string };

export type GatewayMessage = Envelope<FromGateway>;
export type CompanionMessage = Envelope<FromCompanion>;
