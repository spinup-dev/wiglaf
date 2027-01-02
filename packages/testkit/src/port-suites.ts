import { accessSuite } from './access.ts';
import { browserDriverSuite } from './browser.ts';
import { budgetSuite } from './budget.ts';
import { channelAdapterSuite } from './channels.ts';
import { clockSuite, idSourceSuite } from './clock.ts';
import { actorDoorSuite, commandBusSuite } from './commands-actors.ts';
import { auditSuite, mailerSuite, notifierSuite, speechWriterSuite } from './comms.ts';
import { controlSuite, picturesSuite } from './control.ts';
import { filesSuite } from './files.ts';
import { handsSuite } from './hands.ts';
import { memorySuite } from './memory.ts';
import { modelCatalogSuite, modelRouterSuite, policyGateSuite, promptBuilderSuite } from './models.ts';
import { netGuardSuite } from './net-guard.ts';
import { paymentsSuite } from './payments.ts';
import { plansSuite } from './plans.ts';
import { pluginsSuite, portabilitySuite, retentionSuite, scannerSuite } from './platform.ts';
import { redactorSuite } from './redactor.ts';
import { quotaSuite, runsSuite, swarmSuite, watchesSuite } from './runs.ts';
import { sandboxDriverSuite } from './sandbox-suite.ts';
import { screenCheckerSuite, screenMakerSuite } from './screens.ts';
import { searchIndexSuite } from './search.ts';
import { sessionsSuite } from './sessions.ts';
import { exporterSuite, sitesSuite } from './sites.ts';
import { fileStoreSuite } from './storage.ts';
import { connectorSuite, toolboxSuite, toolSuite } from './tools.ts';
import { vaultSuite } from './vault.ts';
import { sharedStoreSuite, workStoreSuite } from './work-store.ts';
import { workflowEngineSuite } from './workflow.ts';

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
