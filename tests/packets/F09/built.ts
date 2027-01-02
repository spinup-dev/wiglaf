// What F09 builds, as its tests call it. This file is the one place that says so. What it doesn't name is the builder's own.
//
// packages/block-kit has three doors. The server never loads React, and the web never loads the phone:
//
// 1. src/index.ts
//    createCommandBus(needs: BusNeeds)    The CommandBus of services.ts. It alone runs commands, 'commands.undo' among them.
//    createBlockHost(needs: HostNeeds)    What a workspace has of its blocks: pages, tools, cards, results, settings, export, deleting.
//
//    How a yes comes back to the bus: the act runs again with the same caller, command and input, and with the card's id as
//    its key: run(caller, card.tool, card.args, card.id). The bus reads that card, and runs the act only if it's approved,
//    still in time, and has the same argsHash (else APPROVAL_ARGS_MISMATCH). The key makes it once. So the door of services.ts
//    stays as it is, and nobody runs a command around the bus.
//
//    The risk, usedBy and right of a command in COMMANDS are those of COMMANDS, also when a manifest says something milder.
//
// 2. web/index.tsx
//    BlockKitProvider   What the page around gives: the blocks that are on, what they draw, who reads, where cards come from.
//    ItemSlot           Any item, in any size. The block's own drawing when it has one for that size, else CardView.
//                       When the card is 'not_allowed', or 'failed' with NOT_FOUND, or no block in `blocks` owns it: "You can't open
//                       this", and nothing else of the card.
//    Slot               A place that another block fills. What stands beside `name` goes to whoever fills it, and 'yes' gets its
//                       approvalId and nothing else. With nobody to fill it, it's empty.
//    SettingsFrame      The one frame of Settings. Its list comes from the manifests, by settings.order. The open one has aria-current="page".
//    CardView           The plain card: a CardModel in a size. The phone's is called PhoneCard.
//    PageState          A page's seven states, as drawn on `States`. It's a Panel that fills the box it's put in.
//
// 3. phone/index.tsx, in React Native: BlockKitProvider, ItemSlot, Slot, and PhoneCard, the ready phone card.
//    A block writes one line with it: items: { task: { phone: PhoneCard } }.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FunctionComponent, ReactNode } from 'react';
import type {
  Access,
  Approval,
  ApprovalId,
  Audit,
  BlockContext,
  BlockManifest,
  BlockScreens,
  Caller,
  CardModel,
  Clock,
  CommandAnswer,
  CommandBus,
  IdSource,
  ItemSize,
  Line,
  Millis,
  PolicyGate,
  PolicyInput,
  ProductDefinition,
  ReadState,
  Ref,
  Result,
  ScreenAction,
  SearchIndex,
  SlotName,
  TaskId,
  TurnId,
  WorkspaceId,
} from '../../../packages/protocol/src/index.ts';

export const HERE = join(import.meta.dirname, '../../..');
const KIT = 'packages/block-kit';

// ---------------------------------------------------------------- 1. the server's door
/** A row of `done_commands` in contracts/sqlite. Its `undo` is what undo() needs, so an undo also works after a restart. */
export interface DoneRow {
  key: string;
  type: string;
  inputHash: string;
  answer?: CommandAnswer;
  undo?: unknown;
  undoneAt?: Millis;
  at: Millis;
}
/** What the turn behind a caller is about. Without a turn: no words, 'private_no_train', no addresses. */
export interface Asking extends Pick<PolicyInput, 'personsWords' | 'taint' | 'knownAddresses'> {
  turnId?: TurnId;
  taskId?: TaskId;
}
/** What a command may reach in this caller's workspace. The bus leaves work, shared and doors out for a block that doesn't store 'platform'. */
export type Surroundings = Pick<BlockContext, 'actorKey' | 'files' | 'base' | 'callPlugin' | 'emit' | 'link'> &
  Required<Pick<BlockContext, 'work' | 'shared' | 'doors'>>;

export interface BusNeeds {
  blocks: readonly BlockManifest[];
  access: Access;
  gate: PolicyGate;
  audit: Audit;
  clock: Clock;
  ids: IdSource;
  /** The table `approvals`. The bus puts a card there and reads it. Deciding is not its work. */
  approvals: {
    put(ws: WorkspaceId, card: Approval): Promise<void>;
    get(ws: WorkspaceId, id: ApprovalId): Promise<Approval | undefined>;
  };
  done: {
    get(ws: WorkspaceId, key: string): Promise<DoneRow | undefined>;
    put(ws: WorkspaceId, row: DoneRow): Promise<void>;
  };
  /** The table `workspace_blocks`. 'blocks.set_on' of B24 writes it. */
  isOn(ws: WorkspaceId, blockId: string): Promise<boolean>;
  asking(caller: Caller): Promise<Asking>;
  surroundings(caller: Caller): Promise<Surroundings>;
  /** With one, only its blocks are there. */
  product?: ProductDefinition;
}
/** One kind of store, whole. An item's ref says which block it belongs to. */
export interface WorkspaceStore {
  all(ws: WorkspaceId): Promise<readonly { ref: Ref; body: unknown }[]>;
  deleteAll(ws: WorkspaceId): Promise<{ deleted: number }>;
}
export interface HostNeeds extends BusNeeds {
  search: SearchIndex;
  stores: Readonly<Record<Exclude<BlockManifest['stores'], 'nothing'>, WorkspaceStore>>;
}
export interface Exported {
  /** Every block, also one that's off. `as` is the item's exportAs. */
  blocks: readonly { id: string; items: readonly { ref: Ref; as: readonly string[]; body: unknown }[] }[];
}
export interface BlockHost {
  page(ws: WorkspaceId, path: string): Promise<{ blockId: string; size: 'page' | 'full' } | null>;
  /** The commands a model may be offered. */
  tools(ws: WorkspaceId): Promise<readonly { id: string }[]>;
  card(caller: Caller, ref: Ref): Promise<Result<CardModel>>;
  find(caller: Caller, words: string, page: { limit: number }): ReturnType<SearchIndex['find']>;
  settings(ws: WorkspaceId): Promise<readonly { blockId: string; title: string }[]>;
  /** Both for the caller's workspace. Deleting needs the right that RIGHTS names for it: 'billing'. */
  exportAll(caller: Caller): Promise<Result<Exported>>;
  deleteAll(caller: Caller): Promise<Result<{ deleted: number }>>;
}
export interface ServerDoor {
  createCommandBus(needs: BusNeeds): CommandBus;
  createBlockHost(needs: HostNeeds): BlockHost;
}

// ---------------------------------------------------------------- 2. and 3. the two doors that draw
/** As in packages/i18n. */
export interface Reader {
  language: string;
  timeZone: string;
}
export interface ProviderProps {
  /** Only those that are on. */
  blocks: readonly BlockManifest[];
  /** By block id: what its web/index.tsx or mobile/index.tsx exports. */
  screens: Readonly<Record<string, BlockScreens<FunctionComponent<never>>>>;
  reader: Reader;
  /** A hook, such as the four of client.ts. */
  useCard(ref: Ref): ReadState<CardModel>;
  /** What a button of a card does when it's pressed. */
  act(action: ScreenAction): void;
  children?: ReactNode;
}
/** What a block's own drawing of an item gets, and PhoneCard too. */
export interface CardProps {
  card: CardModel;
}
type Press = { label: Line; onPress(): void };
export type PageStateProps =
  | { state: 'loading' }
  | { state: 'empty'; title: Line; text: Line; action?: Press }
  | { state: 'working'; text: string; onStop(): void }
  | { state: 'offline'; at: Millis }
  | { state: 'not_allowed'; onAsk?(): void }
  | { state: 'limit_reached'; limit: { amount: number; currency: string }; until: Millis; onChange(): void }
  | { state: 'failed'; trade: 'main' | 'code'; title: Line; text: Line; actions: readonly Press[] };

interface DrawingDoor {
  BlockKitProvider: FunctionComponent<ProviderProps>;
  ItemSlot: FunctionComponent<{ ref: Ref; size: ItemSize }>;
  Slot: FunctionComponent<{ name: SlotName } & Record<string, unknown>>;
}
export interface WebDoor extends DrawingDoor {
  CardView: FunctionComponent<CardProps & { size: ItemSize }>;
  SettingsFrame: FunctionComponent<{ open: string; children?: ReactNode }>;
  PageState: FunctionComponent<PageStateProps & { reader: Reader }>;
}
export interface PhoneDoor extends DrawingDoor {
  PhoneCard: FunctionComponent<CardProps>;
}

// ---------------------------------------------------------------- opening them
const notBuilt = (what: string): Error => new Error(`not built: F09. ${KIT}/${what}`);
/** The path of a door, or "not built". */
export const pathOf = (door: 'src/index.ts' | 'web/index.tsx' | 'phone/index.tsx'): string => {
  const path = join(HERE, KIT, door);
  if (!existsSync(path)) throw notBuilt(`${door} isn't there`);
  return path;
};
export const opened = <T extends object>(door: string, found: object, names: readonly (keyof T & string)[]): T => {
  const missing = names.find((name) => !(name in found));
  if (missing) throw notBuilt(`${door} gives no ${missing}`);
  return found as T;
};
export const loadServer = async (): Promise<ServerDoor> =>
  opened<ServerDoor>('src/index.ts', await import(pathToFileURL(pathOf('src/index.ts')).href), [
    'createCommandBus',
    'createBlockHost',
  ]);
export const loadWeb = async (): Promise<WebDoor> =>
  opened<WebDoor>('web/index.tsx', await import(pathToFileURL(pathOf('web/index.tsx')).href), [
    'BlockKitProvider',
    'ItemSlot',
    'Slot',
    'CardView',
    'SettingsFrame',
    'PageState',
  ]);
