// What F09 builds, as its tests call it. Everything else inside packages/block-kit is the builder's own.
//
// packages/block-kit/src/index.ts (server-safe: must not import React or React Native)
//   createCommandBus(needs: CommandBusNeeds): CommandBus
//     Runs commands of registered blocks (and owns `commands.undo`). Checks enabled state, usedBy,
//     Zod input/output schemas, Access.require, idempotency (same key+input returns cached answer;
//     same key+other input gives KEY_REUSED), PolicyGate, Approval creation (consequential commands
//     never execute without a yes, whoever calls them), Audit logging, ctx.call() through the gate
//     (returning NEEDS_YES with approvalId), and platform-only ctx.work/ctx.shared/ctx.doors.
//   createBlockHost(needs: BlockHostNeeds): BlockHost
//     Joins registered blocks with a workspace's enabled state, optional ProductDefinition, search
//     filtering, page/tool/card/settings resolution, and workspace export & deletion across every
//     store kind named by each manifest ('files' | 'base' | 'platform' | 'nothing').
//
// packages/block-kit/web/index.tsx (React web door)
//   BlockKitProvider     Context provider with blocks, screens, enabledBlocks, resolveCard, product
//   ItemFrame            Frame component for each ItemSize ('tile' | 'card' | 'panel' | 'page' | 'phone')
//   ItemSlot             Draws any item ref in any ItemSize via the owning block or CardModel;
//                        draws "You can't open this" without any title when denied, missing or off
//   CardView             Draws a CardModel in any ItemSize (including the ready phone card)
//   Slot                 Draws a named SlotName ('composer' | 'yes' | 'working' | 'steps' | 'chat_panel' | 'plain_today')
//   SettingsFrame        Settings layout whose nav list comes from enabled manifests sorted by settings.order
//   PageState            Draws each of the 7 page states ('loading' | 'empty' | 'working' | 'offline' |
//                        'not_allowed' | 'limit_reached' | 'failed') matching design/screens/web/*/States.html
//
// packages/block-kit/web/drawn.tsx
//   drawn: Drawn<ComponentType> holding out parts.PageState for each of the 7 page states at width 328px
//   (matching the 4-column panels of design/screens/web/{dark,light}/States.html) for BLK-7.spec.ts.
//
// packages/block-kit/phone/index.tsx (React Native door)
//   Exports PhoneCard (ready phone card from CardModel, plus "You can't open this" with no title),
//   ItemFrame, ItemSlot and Slot.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ComponentType, ReactNode } from 'react';
// One protocol door: the generated barrel re-exports the frozen contracts and resolves `zod`
// from packages/protocol. Importing contracts/protocol/block.ts directly pulls a bare `zod`
// import into a folder that has no node_modules link of its own.
import type {
  Access,
  Approval,
  ApprovalId,
  Audit,
  BaseId,
  BlockContext,
  BlockManifest,
  BlockScreens,
  Caller,
  CardModel,
  Clock,
  CommandBus,
  CommandSpec,
  FileStore,
  IdSource,
  ItemSize,
  PolicyGate,
  ProductDefinition,
  Ref,
  Result,
  Role,
  SearchIndex,
  SharedStore,
  SlotName,
  WorkStore,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

export const HERE = join(import.meta.dirname, '../../..');
export const PACKAGE = 'packages/block-kit';

export interface ApprovalSink {
  put(approval: Approval): Promise<void>;
  get?(id: ApprovalId): Promise<Approval | undefined>;
}

export interface BaseWorkspaceStore {
  forWorkspace(ws: WorkspaceId): (id: BaseId) => ReturnType<BlockContext['base']>;
  exportWorkspace(ws: WorkspaceId): Promise<readonly { baseId: BaseId; rows: readonly unknown[] }[]>;
  deleteWorkspace(ws: WorkspaceId): Promise<{ removed: number }>;
}

export interface PlatformWorkspaceStore {
  workFor(ws: WorkspaceId): WorkStore;
  sharedFor(ws: WorkspaceId): SharedStore;
  exportWorkspace(ws: WorkspaceId): Promise<readonly { table: string; rows: readonly unknown[] }[]>;
  deleteWorkspace(ws: WorkspaceId): Promise<{ removed: number }>;
}

export interface CommandBusNeeds {
  blocks: readonly BlockManifest[];
  access: Access;
  gate: PolicyGate;
  audit: Audit;
  clock: Clock;
  ids: IdSource;
  approvals: ApprovalSink;
  isEnabled?: (ws: WorkspaceId, blockId: string) => boolean | Promise<boolean>;
  files?: (ws: WorkspaceId) => BlockContext['files'];
  base?: (ws: WorkspaceId, id: BaseId) => ReturnType<BlockContext['base']>;
  work?: WorkStore | ((ws: WorkspaceId) => WorkStore);
  shared?: SharedStore | ((ws: WorkspaceId) => SharedStore);
  doors?: BlockContext['doors'];
  emit?: (ws: WorkspaceId, event: string, ref: Ref) => Promise<void>;
  link?: (ws: WorkspaceId, from: Ref, to: Ref, relation: string, note?: string) => Promise<void>;
  product?: ProductDefinition;
}

export interface BlockHostNeeds extends CommandBusNeeds {
  fileStore?: FileStore & {
    listWorkspace?(ws: WorkspaceId): Promise<readonly { key: string; bytes: Uint8Array }[]>;
  };
  baseStore?: BaseWorkspaceStore;
  platformStore?: PlatformWorkspaceStore;
  search?: SearchIndex;
  deleteSearchForWorkspace?: (ws: WorkspaceId) => Promise<number>;
}

export interface WorkspaceExport {
  workspaceId: WorkspaceId;
  blocks: readonly {
    blockId: string;
    stores: BlockManifest['stores'];
    exportAs: readonly string[];
    items: readonly unknown[];
  }[];
}

export interface BlockHost {
  readonly bus: CommandBus;
  /** The product this host serves, when the composition picked one. Drives which blocks show. */
  readonly product?: ProductDefinition;
  isEnabled(ws: WorkspaceId, blockId: string): Promise<boolean>;
  setEnabled(ws: WorkspaceId, blockId: string, on: boolean): Promise<void>;
  pageFor(ws: WorkspaceId, path: string): Promise<{ blockId: string; path: string; size: 'page' | 'full' } | null>;
  toolsFor(ws: WorkspaceId): Promise<readonly ({ id: string; version: string } & CommandSpec<unknown, unknown>)[]>;
  cardFor(caller: Caller, ref: Ref): Promise<Result<CardModel>>;
  search(
    who: { workspaceId: WorkspaceId; userId: Caller['onBehalfOf']; role: Role },
    words: string,
    page?: { limit: number; cursor?: string },
  ): Promise<{ rows: readonly { ref: Ref; title: string; snippet?: string; type: string }[]; cursor?: string }>;
  settingsFor(ws: WorkspaceId): Promise<readonly { blockId: string; title: string; order: number }[]>;
  exportWorkspace(ws: WorkspaceId, caller: Caller): Promise<Result<WorkspaceExport>>;
  deleteWorkspace(ws: WorkspaceId, caller: Caller): Promise<Result<{ removed: number }>>;
}

export type BlockKitCore = {
  createCommandBus: (needs: CommandBusNeeds) => CommandBus;
  createBlockHost: (needs: BlockHostNeeds) => BlockHost;
};

export type PageStateKind = 'loading' | 'empty' | 'working' | 'offline' | 'not_allowed' | 'limit_reached' | 'failed';

export type BlockKitProviderProps = {
  blocks: readonly BlockManifest[];
  screens: Readonly<Record<string, BlockScreens<ComponentType<Record<string, unknown>>>>>;
  enabledBlocks?: ReadonlySet<string>;
  cards?: Readonly<Record<Ref, Result<CardModel>>>;
  product?: ProductDefinition;
  children: ReactNode;
};

export type BlockKitWeb = {
  BlockKitProvider: ComponentType<BlockKitProviderProps>;
  ItemFrame: ComponentType<{ size: ItemSize; children: ReactNode }>;
  ItemSlot: ComponentType<{ ref: Ref; size: ItemSize }>;
  CardView: ComponentType<{ model: CardModel; size: ItemSize }>;
  Slot: ComponentType<{ name: SlotName; props?: Record<string, unknown> }>;
  SettingsFrame: ComponentType<{ activeBlockId?: string; children?: ReactNode }>;
  PageState: ComponentType<{ state: PageStateKind }>;
};

export type BlockKitPhone = {
  // The ready phone card: a CardModel drawn on the phone, with the same no-access line and no title.
  PhoneCard: ComponentType<{ model: CardModel }>;
  ItemFrame: ComponentType<{ size: Extract<ItemSize, 'card' | 'page' | 'phone'>; children: ReactNode }>;
  ItemSlot: ComponentType<{ ref: Ref; size?: Extract<ItemSize, 'card' | 'page' | 'phone'> }>;
  Slot: ComponentType<{ name: SlotName; props?: Record<string, unknown> }>;
};

const notBuilt = (detail: string): Error => new Error(`not built: F09. ${detail}`);

const loadDoor = async <T extends Record<string, unknown>>(
  relPath: string,
  names: (keyof T & string)[],
): Promise<T> => {
  const full = join(HERE, PACKAGE, relPath);
  if (!existsSync(full)) throw notBuilt(`There is no ${PACKAGE}/${relPath}`);
  const mod = (await import(/* @vite-ignore */ pathToFileURL(full).href)) as Partial<T>;
  for (const name of names) {
    if (mod[name] === undefined) throw notBuilt(`${PACKAGE}/${relPath} gives no ${name}`);
  }
  return mod as T;
};

export const loadCore = (): Promise<BlockKitCore> =>
  loadDoor<BlockKitCore>('src/index.ts', ['createCommandBus', 'createBlockHost']);

export const loadCommandBus = async (): Promise<BlockKitCore['createCommandBus']> => {
  const { createCommandBus } = await loadDoor<Pick<BlockKitCore, 'createCommandBus'>>('src/index.ts', [
    'createCommandBus',
  ]);
  return createCommandBus;
};

export const loadWeb = (): Promise<BlockKitWeb> =>
  loadDoor<BlockKitWeb>('web/index.tsx', [
    'BlockKitProvider',
    'ItemFrame',
    'ItemSlot',
    'CardView',
    'Slot',
    'SettingsFrame',
    'PageState',
  ]);

export const loadPhone = (): Promise<BlockKitPhone> =>
  loadDoor<BlockKitPhone>('phone/index.tsx', ['PhoneCard', 'ItemFrame', 'ItemSlot', 'Slot']);

export const phoneDoorPath = (): string => join(HERE, PACKAGE, 'phone/index.tsx');

/** Reads the names a door module exports, without importing React Native into Node. */
export const exportedNames = (relPath: string): string[] => {
  const full = join(HERE, PACKAGE, relPath);
  if (!existsSync(full)) throw notBuilt(`There is no ${PACKAGE}/${relPath}`);
  const text = readFileSync(full, 'utf8');
  return [...text.matchAll(/export\s+(?:const|function|class)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1] ?? '');
};
