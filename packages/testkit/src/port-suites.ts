import { channelAdapterSuite, exporterSuite, sitesSuite } from './channels.ts';
import { clockSuite, idSourceSuite } from './clock.ts';
import { actorDoorSuite, commandBusSuite } from './commands-actors.ts';
import { mailerSuite, netGuardSuite, notifierSuite, redactorSuite, speechWriterSuite } from './comms.ts';
import { browserDriverSuite, modelRouterSuite } from './drivers.ts';
import { filesSuite } from './files.ts';
import { controlSuite, handsSuite, picturesSuite } from './hands-control.ts';
import { memorySuite, sharedStoreSuite, workStoreSuite } from './memory-work.ts';
import {
  plansSuite,
  pluginsSuite,
  portabilitySuite,
  retentionSuite,
  scannerSuite,
  screenCheckerSuite,
  screenMakerSuite,
} from './platform.ts';
import {
  accessSuite,
  connectorSuite,
  modelCatalogSuite,
  policyGateSuite,
  promptBuilderSuite,
  sessionsSuite,
  toolboxSuite,
  toolSuite,
} from './roles-models.ts';
import { quotaSuite, runsSuite, swarmSuite, watchesSuite, workflowEngineSuite } from './runs-workflow.ts';
import { sandboxDriverSuite } from './sandbox.ts';
import { auditSuite, fileStoreSuite, searchIndexSuite } from './storage.ts';
import { budgetSuite, paymentsSuite, vaultSuite } from './vault-budget.ts';

export const portSuites = {
  Clock: clockSuite,
  IdSource: idSourceSuite,
  FileStore: fileStoreSuite,
  Vault: vaultSuite,
  Audit: auditSuite,
  Budget: budgetSuite,
  Notifier: notifierSuite,
  SearchIndex: searchIndexSuite,
  SpeechWriter: speechWriterSuite,
  Mailer: mailerSuite,
  Payments: paymentsSuite,
  ChannelAdapter: channelAdapterSuite,
  SandboxDriver: sandboxDriverSuite,
  BrowserDriver: browserDriverSuite,
  ModelRouter: modelRouterSuite,
  Access: accessSuite,
  Sessions: sessionsSuite,
  PolicyGate: policyGateSuite,
  Redactor: redactorSuite,
  NetGuard: netGuardSuite,
  CommandBus: commandBusSuite,
  ActorDoor: actorDoorSuite,
  ModelCatalog: modelCatalogSuite,
  PromptBuilder: promptBuilderSuite,
  Tool: toolSuite,
  ToolBox: toolboxSuite,
  Connector: connectorSuite,
  Memory: memorySuite,
  Quota: quotaSuite,
  Runs: runsSuite,
  Watches: watchesSuite,
  Swarm: swarmSuite,
  WorkflowEngine: workflowEngineSuite,
  Hands: handsSuite,
  Control: controlSuite,
  Pictures: picturesSuite,
  Files: filesSuite,
  Exporter: exporterSuite,
  Sites: sitesSuite,
  ScreenChecker: screenCheckerSuite,
  Plugins: pluginsSuite,
  Scanner: scannerSuite,
  Retention: retentionSuite,
  Plans: plansSuite,
  Portability: portabilitySuite,
  WorkStore: workStoreSuite,
  SharedStore: sharedStoreSuite,
  ScreenMaker: screenMakerSuite,
};
