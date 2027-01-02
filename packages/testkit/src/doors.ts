import type { Doors } from '../../protocol/src/index.ts';
import { type AccessOptions, fakeAccess } from './access.ts';
import { fakeBudget } from './budget.ts';
import { fakeChannelAdapter } from './channels.ts';
import { CommandDoor } from './command-door.ts';
import { actorsOf, busOf } from './commands-actors.ts';
import { fakeAudit, fakeMailer, fakeNotifier, fakeSpeechWriter } from './comms.ts';
import { fakeControl, fakePictures } from './control.ts';
import type { Timed } from './core.ts';
import { fakeFiles } from './files.ts';
import { fakeHands } from './hands.ts';
import { fakeMemory } from './memory.ts';
import { fakeModelCatalog, fakeModelRouter, fakePolicyGate, fakePromptBuilder } from './models.ts';
import { fakeNetGuard } from './net-guard.ts';
import { fakePayments } from './payments.ts';
import { fakePlans, type PlanOptions } from './plans.ts';
import { fakePlugins, fakePortability, fakeRetention, fakeScanner } from './platform.ts';
import { fakeRedactor } from './redactor.ts';
import { fakeQuota, fakeRuns, fakeSwarm, fakeWatches } from './runs.ts';
import { fakeScreenChecker, fakeScreenMaker } from './screens.ts';
import { fakeSearchIndex } from './search.ts';
import { fakeSessions, type SessionsOptions } from './sessions.ts';
import { fakeExporter, fakeSites } from './sites.ts';
import { fakeFileStore } from './storage.ts';
import { fakeConnector, fakeToolBox } from './tools.ts';
import { fakeVault } from './vault.ts';
import { fakeWorkflowEngine } from './workflow.ts';

/** One clock, one plan and one person for the whole bag. */
export interface DoorsOptions extends Timed, PlanOptions, SessionsOptions, AccessOptions {}

/** Who was shut out is out everywhere, and a card that the bus made is decided at the agent's door. */
const whoDoors = (o: DoorsOptions) => {
  const access = fakeAccess(o);
  const door = new CommandDoor({ ...o, access });
  return { access, sessions: fakeSessions(o), bus: busOf(door), actors: actorsOf(door) };
};

const turnDoors = (o: DoorsOptions) => ({
  gate: fakePolicyGate(),
  redactor: fakeRedactor(),
  net: fakeNetGuard(),
  router: fakeModelRouter(),
  catalog: fakeModelCatalog(),
  prompt: fakePromptBuilder(),
  tools: fakeToolBox(),
  connectors: [fakeConnector()],
  memory: fakeMemory(o),
  quota: fakeQuota(),
  runs: fakeRuns(),
  watches: fakeWatches(),
  swarm: fakeSwarm(),
  workflows: fakeWorkflowEngine(o),
});

/** The pictures are covered while someone has control. */
const handDoors = (o: DoorsOptions) => {
  const control = fakeControl(o);
  return { hands: fakeHands(o), control, pictures: fakePictures({ ...o, holderOf: control.holderOf }) };
};

const workDoors = (o: DoorsOptions) => ({
  store: fakeFileStore(),
  files: fakeFiles(o),
  exporters: [fakeExporter()],
  sites: fakeSites(),
  screens: fakeScreenMaker(),
  screenChecker: fakeScreenChecker(),
  search: fakeSearchIndex(),
  vault: fakeVault(o),
  budget: fakeBudget(o),
  audit: fakeAudit(),
  notifier: fakeNotifier(),
  mailer: fakeMailer(),
  speech: fakeSpeechWriter(),
  adapters: [fakeChannelAdapter(o)],
  plugins: fakePlugins(),
  scanner: fakeScanner(),
  retention: fakeRetention(),
  plans: fakePlans(o),
  payments: fakePayments(o),
  portability: fakePortability(),
});

/** A bag of its own on each call. Inside it, the doors that are about the same thing agree with each other. */
export const fakeDoors = (options: DoorsOptions = {}): Doors => ({
  ...whoDoors(options),
  ...turnDoors(options),
  ...handDoors(options),
  ...workDoors(options),
});
