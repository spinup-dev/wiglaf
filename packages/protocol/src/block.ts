import type { ZodType } from 'zod';
import type { UsedBy } from './command-spec.ts';
import type { CommandId, InputOf, OutputOf } from './commands.ts';
import type { BrowserTier, SandboxTier } from './compute.ts';
import type { AppError, Result } from './errors.ts';
import type { ActorKey, BaseId, Ref, WorkspaceId } from './ids.ts';
import type { ActEffect, PrivacyTier, Right, Risk } from './policy.ts';
import type { CardModel } from './screen.ts';
import type { Doors, SharedStore, WorkStore } from './services.ts';
import type { ArtifactKind } from './work.ts';

type __ContractImports = "import type { ZodType } from 'zod'; import type { ActorKey, BaseId, Ref, WorkspaceId } from './ids.ts'; import type { AppError, Result } from './errors.ts'; import type { ActEffect, PrivacyTier, Right, Risk } from './policy.ts'; import type { ArtifactKind } from './work.ts'; import type { BrowserTier, SandboxTier } from './compute.ts'; import type { CardModel } from './screen.ts'; import type { UsedBy } from './command-spec.ts'; import type { CommandId, InputOf, OutputOf } from './commands.ts'; import type { Doors, SharedStore, WorkStore } from './services.ts';";

/** Command pattern. People and helpers run the same object, so both get the same checks. */
export interface BlockCommand<I, O> {
  id: `${string}.${string}`;                                 // 'records.update'
  version: string;
  title(input: I): string;                                   // "Change 3 customers?", the approval card's heading
  input: ZodType<I>;
  output: ZodType<O>;
  risk: Risk;
  usedBy: UsedBy;
  right?: Right;                                             // 'use' when it's left out
  /** For the card: the act, the account, every recipient, every file, anything unusual. Left out only when risk is 'read' or 'draft'.
   *  It may look things up. The connection's id is always in the input, so a changed account changes the hash. */
  effect?(ctx: BlockContext, input: I): Promise<ActEffect>;
  run(ctx: BlockContext, input: I): Promise<Result<O>>;
  /** Memento pattern. Every command with risk 'change' has one. Gives back what puts things as they were. */
  undo?(ctx: BlockContext, input: I, output: O): Promise<Result<void>>;
}
// A manifest holds commands of different shapes. defineCommand() keeps each one typed where it's written.
// The word "any" is kept out of the code: this stands for a command of any shape, and loses only its types.
type AnyShape<_S extends string> = unknown;
export type AnyCommand = BlockCommand<AnyShape<'any'>, AnyShape<'any'>>;
export const defineCommand = <I, O>(command: BlockCommand<I, O>): BlockCommand<I, O> => command;
/** The same, for an id of our own list: the compiler then checks input and output against commands.ts. defineCommand<...Cmd<'tasks.get'>> */
export type Cmd<C extends CommandId> = BlockCommand<InputOf<C>, OutputOf<C>> & { id: C };

export type ItemSize = 'tile' | 'card' | 'panel' | 'page' | 'phone';
export interface BlockItem {
  type: string;                                              // the middle of item://<block>/<type>/<id>
  exportAs: string[]; artifactKind?: ArtifactKind;
  /** Without access it gives NOT_FOUND, and the slot says "You can't open this" with no title. */
  card(ctx: BlockContext, ref: Ref): Promise<Result<CardModel>>;
}

/** What the server needs. No React in here: what a block draws is a BlockScreens, in its web/ and mobile/ folders. */
export interface BlockManifest {
  id: string;
  version: string;
  name: string;                                              // the word on the screen
  icon: string;                                              // a meaning, such as 'sheet', looked up in packages/tokens
  /** files: docs, sheets, apps and the like. base: records. platform: the tables in contracts/, only for the blocks that come with the product.
   *  nothing: it shows something that lives elsewhere, such as mail. */
  stores: 'files' | 'base' | 'platform' | 'nothing';
  worker?: ActorKey[0];
  /** Its addresses. '/f/:slug' belongs to all kinds of files: the page is picked by the file's kind. */
  pages: { path: string; size: 'page' | 'full' }[];          // full: without the left bar, such as sign-in
  bar?: 'always' | 'pinned';                                 // always: in the left bar for everyone. pinned: when the person pins it. Left out: only on the Tools page
  settings?: { title: string; order: number };               // it has a page in Settings, inside <SettingsFrame>
  items: BlockItem[];
  commands: AnyCommand[];
  events: string[];                                          // 'records.changed'
  needs?: { blocks?: string[]; connections?: string[] };
}

/** What web/index.tsx and mobile/index.tsx export, as `screens`. C is the component type of React or React Native, so this file needs neither. */
export interface BlockScreens<C> {
  pages: Record<string, () => Promise<{ Page: C }>>;         // the same paths as in the manifest. Loaded when they're opened
  items: Record<string, Partial<Record<ItemSize, C>>>;       // by item type
  slots?: Partial<Record<SlotName, C>>;
  settings?: () => Promise<{ Page: C }>;
}
/** Empty places that one block leaves for another, so no block draws another one's things.
 *  <Slot name="yes" /> and <ItemSlot ref={ref} size="card" /> are in block-kit, and the registry fills them. */
export type SlotName =
  | 'composer'                                               // chat: the box you write in
  | 'yes'                                                    // approvals: the whole card. Takes an approvalId and nothing else
  | 'working'                                                // helpers: the small crew on a live screen
  | 'steps'                                                  // tasks: a task's steps, beside a file, the code or a computer
  | 'chat_panel'                                             // chat: the answer beside a live screen, a sheet on the phone
  | 'plain_today';                                           // today: what live-screens shows when nothing fits

export interface BlockContext {
  workspaceId: WorkspaceId;
  actorKey: ActorKey;
  by: { kind: 'person' | 'agent'; id: string; onBehalfOf?: string };
  /** The strictest thing read in this turn. files.save() uses it unless told something stricter. Reading a private base raises it. */
  taint: PrivacyTier;
  now(): number;
  signal: AbortSignal;
  files: {
    read(ref: Ref): Promise<Result<{ body: Uint8Array; hash: string }>>;
    save(ref: Ref | null, body: Uint8Array, opts: { kind: ArtifactKind; title?: string; baseHash?: string; taint?: PrivacyTier; line?: string; madeFrom?: readonly { ref: Ref; line: string }[] }): Promise<Result<{ ref: Ref; hash: string; version: number }>>;
  };
  base(id: BaseId): {
    read(sql: string, args?: readonly unknown[]): Promise<Result<unknown[]>>;
    write(sql: string, args?: readonly unknown[]): Promise<Result<void>>;
  };
  /** Only for a block that stores 'platform'. For any other one these three are left out, and F09 checks it. */
  work?: WorkStore;
  shared?: SharedStore;
  doors?: Omit<Doors, 'bus' | 'gate' | 'net' | 'redactor'>;   // the gate and the log are around every command already, so nobody needs to call them
  /** Another block's command, through the gate. NEEDS_YES says that a card waits. Ids are in commands.ts. */
  call<C extends CommandId>(command: C, input: InputOf<C>): Promise<Result<OutputOf<C>>>;
  callPlugin(command: `${string}.${string}`, input: unknown): Promise<Result<unknown>>;
  emit(event: string, ref: Ref): Promise<void>;
  link(from: Ref, to: Ref, relation: string, note?: string): Promise<void>;
}

export interface ProductConfig {
  id: string;                                                // 'assistant', 'sales', or a new one. One file in products/
  hosts: string[];                                           // the web addresses it answers on. That's how a visitor gets this product and not another
  actorKind: 'agent' | 'room' | 'live';
  defaultSandboxTier: SandboxTier;
  defaultBrowserTier: BrowserTier;
  brief: boolean;                                            // makes a morning brief
}
export interface ProductDefinition extends ProductConfig {
  blocks: { id: string; pinned?: boolean }[];
  home: 'today' | Ref | `block:${string}`;
  templates?: string[];                                      // 'records/sales'
  layout: 'deck' | 'chat_only' | 'headless' | 'channels' | 'board';
}
export type { AppError };
