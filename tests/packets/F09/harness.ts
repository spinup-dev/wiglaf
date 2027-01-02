// One wired block-kit world for the contract tests that need the host and every store.
// Each test file makes its own workspace id; the stores are fakes until F04's testkit lands.
import type { BlockManifest, CommandBus, ProductDefinition, WorkspaceId } from '../../../packages/protocol/src/index.ts';
import { loadCore, type BlockHost } from './built.ts';
import {
  makeAccess,
  makeApprovals,
  makeAudit,
  makeBaseStore,
  makeClock,
  makeFileStore,
  makeGate,
  makeIds,
  makePlatformStore,
  makeSearchIndex,
  type FakeBaseStore,
  type FakeFileStore,
  type FakePlatformStore,
  type FakeSearchIndex,
  type RecordedApprovals,
  type RecordedAudit,
  type RecordedGate,
} from './fakes.ts';
import {
  makeDocsBlock,
  makeMailBlock,
  makeProbes,
  makeRecordsBlock,
  makeTasksBlock,
  type SampleProbes,
} from './sample.ts';

export interface World {
  host: BlockHost;
  bus: CommandBus;
  blocks: readonly BlockManifest[];
  probes: SampleProbes;
  files: FakeFileStore;
  bases: FakeBaseStore;
  platform: FakePlatformStore;
  search: FakeSearchIndex;
  audit: RecordedAudit;
  approvals: RecordedApprovals;
  gate: RecordedGate;
  clock: ReturnType<typeof makeClock>;
}

export interface WorldOptions {
  product?: ProductDefinition;
  gateDecide?: Parameters<typeof makeGate>[0];
  blocks?: BlockManifest[];
}

export const sampleBlocks = (probes: SampleProbes): BlockManifest[] => [
  makeTasksBlock(probes),
  makeDocsBlock(probes),
  makeRecordsBlock(probes),
  makeMailBlock(probes),
];

export const setupWorld = async (ws: WorkspaceId, options: WorldOptions = {}): Promise<World> => {
  // Loaded first, so before F09 is built every test here fails with "not built: F09".
  const { createBlockHost } = await loadCore();

  const probes = makeProbes();
  const files = makeFileStore();
  const bases = makeBaseStore();
  const platform = makePlatformStore();
  const search = makeSearchIndex();
  const audit = makeAudit();
  const approvals = makeApprovals();
  const gate = makeGate(options.gateDecide);
  const clock = makeClock();
  const ids = makeIds('w');
  const blocks = options.blocks ?? sampleBlocks(probes);

  const host = createBlockHost({
    blocks,
    access: makeAccess(),
    gate,
    audit,
    clock,
    ids,
    approvals,
    files: (workspace) => files.contextFor(workspace),
    base: (workspace, id) => bases.forWorkspace(workspace)(id),
    work: (workspace) => platform.workFor(workspace),
    shared: (workspace) => platform.sharedFor(workspace),
    fileStore: files,
    baseStore: bases,
    platformStore: platform,
    search,
    deleteSearchForWorkspace: (workspace) => search.deleteWorkspace(workspace),
    ...(options.product ? { product: options.product } : {}),
  });

  return {
    host,
    bus: host.bus,
    blocks,
    probes,
    files,
    bases,
    platform,
    search,
    audit,
    approvals,
    gate,
    clock,
  };
};

/** Runs commands.undo for the command that used `originalKey`. */
export const undoWith = (
  bus: CommandBus,
  caller: Parameters<CommandBus['run']>[0],
  originalKey: string,
  undoKey: string,
) => bus.run(caller, 'commands.undo', { idempotencyKey: originalKey }, undoKey);
