/** What a screen uses, on the web, the phone and the desktop. packages/client has the real one (W02 createClient), packages/testkit a fakeClient(world).
 *  A component never fetches: it uses these four hooks. They're typed here as plain functions, so this file needs no React. */

import type { InputOf, OutputOf, ReadId, WriteId } from './commands.ts';
import type { AppError } from './errors.ts';
import type { ActorKey, InvitationId, Language, Ref, UserId, WorkspaceId } from './ids.ts';
import type { Role } from './policy.ts';
import type { ClientCommand, CommandAnswer, ServerEvent } from './wire.ts';

type __ContractImports = "import type { Language, InvitationId, Ref, UserId, WorkspaceId } from './ids.ts'; import type { AppError } from './errors.ts'; import type { Role } from './policy.ts'; import type { ActorKey } from './ids.ts'; import type { InputOf, OutputOf, ReadId, WriteId } from './commands.ts'; import type { ClientCommand, CommandAnswer, ServerEvent } from './wire.ts';";

/** What the screen shows comes from `state`, one for each of the states every page needs. `value` stays there while it loads again and while the person is offline. */
export type ReadState<O> =
  | { state: 'loading'; value?: O }
  | { state: 'ready'; value: O; at: number }
  | { state: 'offline'; value?: O; at?: number }             // "Showing what was here at 9:12 AM"
  | { state: 'not_allowed' }
  | { state: 'failed'; error: Omit<AppError, 'detail'>; value?: O };
/** Asks once, keeps the answer, and asks again when an event names the same item or the same block. */
export type UseRead = <C extends ReadId>(command: C, input: InputOf<C>, o?: { on?: ActorKey; skip?: boolean }) => ReadState<OutputOf<C>> & { again(): void };

export type PressState<O> =
  | { state: 'idle' }
  | { state: 'sending' }
  | { state: 'waiting_offline' }                             // it goes out when the line is back. Never for an act that asks for a yes
  | { state: 'needs_yes'; approvalId: string }               // show <Slot name="yes" />
  | { state: 'done'; output: O }
  | { state: 'failed'; error: Omit<AppError, 'detail'> };
/** Makes the idempotency key itself, and keeps it across retries. Nothing with risk 'consequential' is ever shown as done before the server says so. */
export type UseCommand = <C extends WriteId>(command: C, o?: { on?: ActorKey }) => PressState<OutputOf<C>> & { run(input: InputOf<C>): Promise<CommandAnswer<OutputOf<C>>>; undo?(): Promise<void> };   // commands.undo, while it can still be undone
export type UseWire = <T extends ServerEvent['type']>(type: T, listener: (event: Extract<ServerEvent, { type: T }>) => void) => void;
export type UseConnection = () => {
  line: 'online' | 'offline' | 'behind';
  me: Me; workspaceId: WorkspaceId; switchTo(ws: WorkspaceId): void;
  /** For the messages that aren't commands: a turn, a yes, a stop, watching, taking control. Resolves when the actor has it. */
  send(command: WithoutKey<ClientCommand>): Promise<void>;
  open(ref: Ref): void;
};
type WithoutKey<C> = C extends unknown ? Omit<C, 'idempotencyKey'> : never;

/** The same without React, for the desktop's quick box, the extension and tests. */
export interface Client {
  read<C extends ReadId>(command: C, input: InputOf<C>, on?: ActorKey): Promise<CommandAnswer<OutputOf<C>>>;
  run<C extends WriteId>(command: C, input: InputOf<C>, on?: ActorKey): Promise<CommandAnswer<OutputOf<C>>>;
  send(command: WithoutKey<ClientCommand>): Promise<void>;
  on(listener: (event: ServerEvent) => void): () => void;
  /** POST .../uploads. 30 MB at most. */
  upload(file: Blob, name: string, progress?: (share: number) => void): Promise<CommandAnswer<{ ref: Ref; name: string; type: string; bytes: number }>>;
  /** POST .../speech. The words go into the box, and the person presses send. */
  write(sound: Blob): Promise<CommandAnswer<{ text: string }>>;
  /** POST .../connections/:provider/start. Gives the address where the person signs in. They come back through GET /oauth/:provider/return. */
  connect(provider: string, again?: string): Promise<CommandAnswer<{ url: string }>>;
  /** Removes everything of this person from the device. */
  signOut(): Promise<void>;
}

/** GET /me. The four things before any workspace is open can't be commands, so they're routes of K03: GET /me, POST /workspaces,
 *  GET /invitations/:token, and POST /invitations/:token with { answer: 'accept' | 'decline' }.
 *  An invitation that was used, ran out or was never there gives EXPIRED, the same words for all three. */
export interface Me { id: UserId; name: string; email: string; imageUrl?: string; language: Language; workspaces: readonly { id: WorkspaceId; name: string; type: 'personal' | 'team'; role: Role }[]; mustAgree: readonly { document: 'terms' | 'privacy'; version: string; url: string }[] }
export interface InvitationLook { id: InvitationId; workspace: string; invitedBy: string; role: Role; channel?: string; email: string }

/** What the part of block-kit that a screen uses looks like. */
export interface Hooks { useRead: UseRead; useCommand: UseCommand; useWire: UseWire; useConnection: UseConnection }
