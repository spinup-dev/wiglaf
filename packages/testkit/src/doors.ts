import type { Doors } from '../../protocol/src/index.ts';
import { fakeChannelAdapter, fakeExporter, fakeSites } from './channels.ts';
import { fakeActorDoor, fakeCommandBus } from './commands-actors.ts';
import { fakeMailer, fakeNetGuard, fakeNotifier, fakeRedactor, fakeSpeechWriter } from './comms.ts';
import { fakeModelRouter } from './drivers.ts';
import { fakeFiles } from './files.ts';
import { fakeControl, fakeHands, fakePictures } from './hands-control.ts';
import { fakeMemory } from './memory-work.ts';
import {
  fakePlans,
  fakePlugins,
  fakePortability,
  fakeRetention,
  fakeScanner,
  fakeScreenChecker,
  fakeScreenMaker,
} from './platform.ts';
import {
  fakeAccess,
  fakeConnector,
  fakeModelCatalog,
  fakePolicyGate,
  fakePromptBuilder,
  fakeSessions,
  fakeToolBox,
} from './roles-models.ts';
import { fakeQuota, fakeRuns, fakeSwarm, fakeWatches, fakeWorkflowEngine } from './runs-workflow.ts';
import { fakeAudit, fakeFileStore, fakeSearchIndex } from './storage.ts';
import { fakeBudget, fakePayments, fakeVault } from './vault-budget.ts';

const turnDoors = () => ({
  access: fakeAccess(),
  sessions: fakeSessions(),
  gate: fakePolicyGate(),
  redactor: fakeRedactor(),
  net: fakeNetGuard(),
  bus: fakeCommandBus(),
  actors: fakeActorDoor(),
  router: fakeModelRouter(),
  catalog: fakeModelCatalog(),
  prompt: fakePromptBuilder(),
  tools: fakeToolBox(),
  connectors: [fakeConnector()],
  memory: fakeMemory(),
  quota: fakeQuota(),
  runs: fakeRuns(),
  watches: fakeWatches(),
  swarm: fakeSwarm(),
  workflows: fakeWorkflowEngine(),
  hands: fakeHands(),
});

const workDoors = () => ({
  control: fakeControl(),
  pictures: fakePictures(),
  store: fakeFileStore(),
  files: fakeFiles(),
  exporters: [fakeExporter()],
  sites: fakeSites(),
  screens: fakeScreenMaker(),
  screenChecker: fakeScreenChecker(),
  search: fakeSearchIndex(),
  vault: fakeVault(),
  budget: fakeBudget(),
  audit: fakeAudit(),
  notifier: fakeNotifier(),
  mailer: fakeMailer(),
  speech: fakeSpeechWriter(),
  adapters: [fakeChannelAdapter()],
  plugins: fakePlugins(),
  scanner: fakeScanner(),
  retention: fakeRetention(),
  plans: fakePlans(),
  payments: fakePayments(),
  portability: fakePortability(),
});

export const fakeDoors = (): Doors => ({ ...turnDoors(), ...workDoors() });
