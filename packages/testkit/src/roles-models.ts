import type {
  Access,
  AgentId,
  Connector,
  HarnessProfile,
  ModelCandidate,
  ModelCatalog,
  ModelMessage,
  PolicyGate,
  PolicyInput,
  PromptBuilder,
  Sessions,
  Tool,
  ToolBox,
  WorkspaceId,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, fail, ok, okVoid, sha256Hex } from './core.ts';
import { CONNECTION, sampleCaller, sampleEffect, sampleToolSchema, USER, WS } from './samples.ts';

export const fakeAccess = (): Access => {
  const rights = [
    'use',
    'connect_own',
    'approve_own',
    'add_tools',
    'manage',
    'read_private_chat',
    'read_log',
    'billing',
  ];
  return {
    require: async (caller, right, on) => {
      if (!rights.includes(right)) return fail('BAD_INPUT', `unknown right ${right}`);
      if (caller.role === 'guest' && right !== 'use') return fail('NOT_ALLOWED', 'guest may only use');
      void on;
      return okVoid();
    },
    shut: async () => {},
  };
};

export const accessSuite: PortSuite<Access> = async (make) => {
  const access = await make();
  const caller = sampleCaller();
  expectOk(await access.require(caller, 'use'), 'Access.require');
  await access.shut(WS, caller.onBehalfOf);
};

export const fakeSessions = (): Sessions => {
  let seq = 0;
  return {
    caller: async (_request, ws) => ok(sampleCaller(ws === undefined ? {} : { workspaceId: ws })),
    end: async () => {},
    welcome: async () => {
      seq += 1;
      return ok({
        ws: `ws-welcome-${seq}` as WorkspaceId,
        agent: `agent-welcome-${seq}` as AgentId,
      });
    },
  };
};

export const sessionsSuite: PortSuite<Sessions> = async (make) => {
  const sessions = await make();
  const request = new Request('https://app.fake/');
  const caller = expectOk(await sessions.caller(request), 'Sessions.caller');
  assert(caller.workspaceId.length > 0, 'Sessions.caller must return a caller');
  const welcomed = expectOk(await sessions.welcome(caller.onBehalfOf, 'Asia/Kolkata', 'en'), 'Sessions.welcome');
  assert(welcomed.ws.length > 0, 'Sessions.welcome must return a workspace');
  await sessions.end(caller.onBehalfOf, 'all');
};

const samplePolicyInput = (risk: PolicyInput['risk']): PolicyInput => ({
  tool: 'mail.send',
  toolVersion: '1',
  args: {},
  argsHash: '0'.repeat(64),
  risk,
  effect: sampleEffect(),
  personsWords: '',
  taint: 'private_no_train',
  knownAddresses: [],
});

export const fakePolicyGate = (): PolicyGate => ({
  decide: async (input) =>
    input.risk === 'consequential'
      ? { kind: 'ask', reason: 'Consequential acts need a yes', standingAllowed: false }
      : { kind: 'allow' },
});

export const policyGateSuite: PortSuite<PolicyGate> = async (make) => {
  const gate = await make();
  const allowed = await gate.decide(samplePolicyInput('read'));
  assert(allowed.kind === 'allow', 'PolicyGate.decide must allow a read');
  const asked = await gate.decide(samplePolicyInput('consequential'));
  assert(asked.kind === 'ask', 'PolicyGate.decide must ask before a consequential act');
};

const sampleCandidate = (): ModelCandidate => ({
  id: 'fake:model',
  provider: 'fake',
  model: 'fake-model',
  noTrain: true,
  paidBy: 'house',
  capabilities: ['tools', 'json', 'ctx_256k'],
  usdPerMillion: { input: 1, cachedInput: 0.1, output: 2 },
});

const sampleProfile = (id: string): HarnessProfile => ({
  id,
  compactAt: 1000,
  planFirst: false,
  strictToolSchema: false,
  needsChecker: false,
  maxToolCalls: 20,
});

export const fakeModelCatalog = (): ModelCatalog => ({
  candidates: async () => [sampleCandidate()],
  profile: (modelId) => sampleProfile(modelId),
  refresh: async () => ok({ models: 1 }),
});

export const modelCatalogSuite: PortSuite<ModelCatalog> = async (make) => {
  const catalog = await make();
  const candidates = await catalog.candidates(WS, USER, 'triage');
  assert(candidates.length > 0, 'ModelCatalog.candidates must offer a model');
  const first = candidates[0];
  if (!first) throw new Error('ModelCatalog.candidates must not be empty');
  assert(catalog.profile(first.id).id === first.id, 'ModelCatalog.profile must return the profile');
  expectOk(await catalog.refresh(), 'ModelCatalog.refresh');
};

export const fakePromptBuilder = (): PromptBuilder => ({
  build: (p) => ({
    messages: [...p.history, p.message],
    stablePrefixHash: sha256Hex(`${p.productId}:${p.version}:${p.instructions}`),
  }),
  shorten: async (history) => ok(history.slice(-1)),
  outside: (text, from) => `[outside:${from}]\n${text}`,
});

export const promptBuilderSuite: PortSuite<PromptBuilder> = async (make) => {
  const prompt = await make();
  const message: ModelMessage = { role: 'user', content: 'Hello' };
  const built = prompt.build({
    productId: 'assistant',
    version: '1',
    fixedTools: [],
    instructions: 'Be helpful',
    memory: [],
    history: [],
    message,
    language: 'en',
    profile: sampleProfile('fake-model'),
  });
  assert(built.messages.length === 1, 'PromptBuilder.build must include the message');
  assert(built.stablePrefixHash.length === 64, 'PromptBuilder.build must hash the stable prefix');
  const shortened = expectOk(await prompt.shorten([message], async () => ok('short')), 'PromptBuilder.shorten');
  assert(shortened.length === 1, 'PromptBuilder.shorten must return messages');
  const wrapped = prompt.outside('hello', 'a page');
  assert(wrapped.includes('hello') && wrapped.includes('a page'), 'PromptBuilder.outside must mark text');
};

export const fakeTool = (): Tool => ({
  name: 'fake.tool',
  version: '1',
  risk: 'read',
  schema: sampleToolSchema(),
  effect: async () => ok({ ...sampleEffect(), title: 'Fake tool action' }),
  call: async (args) => ok({ value: { args }, sources: [] }),
});

export const toolSuite: PortSuite<Tool> = async (make) => {
  const tool = await make();
  assert(tool.name.length > 0 && tool.version.length > 0, 'Tool must have a name and version');
  const effect = expectOk(await tool.effect({}), 'Tool.effect');
  assert(typeof effect.title === 'string', 'Tool.effect must have a title');
  const called = expectOk(
    await tool.call({}, { idempotencyKey: 'suite-1', signal: new AbortController().signal }),
    'Tool.call',
  );
  assert(Array.isArray(called.sources), 'Tool.call must return sources');
};

export const fakeToolBox = (): ToolBox => {
  const tool = fakeTool();
  return {
    fixed: () => [tool.schema],
    find: async (words, _caller, limit) => {
      const needle = words.toLowerCase();
      const matches =
        needle.length === 0 ||
        tool.name.toLowerCase().includes(needle) ||
        tool.schema.description.toLowerCase().includes(needle);
      return matches ? [{ name: tool.name, line: tool.schema.description }].slice(0, limit) : [];
    },
    get: async (name) => (name === tool.name ? ok(tool) : fail('NOT_FOUND', 'tool not found')),
  };
};

export const toolboxSuite: PortSuite<ToolBox> = async (make) => {
  const box = await make();
  const caller = sampleCaller();
  const fixed = box.fixed();
  const found = await box.find('fake', caller, 10);
  assert(Array.isArray(found), 'ToolBox.find must return matches');
  const name = fixed[0]?.name ?? found[0]?.name ?? 'fake.tool';
  const tool = expectOk(await box.get(name, caller), 'ToolBox.get');
  assert(tool.name.length > 0, 'ToolBox.get must return a tool');
};

export const fakeConnector = (): Connector => {
  let seq = 0;
  return {
    id: 'fake-connector',
    scopes: ['read'],
    tools: () => [fakeTool()],
    limits: async () => ok([]),
    changes: async () => {
      seq += 1;
      return ok({ cursor: `cursor-${seq}`, items: [] });
    },
    health: async () => okVoid(),
  };
};

export const connectorSuite: PortSuite<Connector> = async (make) => {
  const connector = await make();
  assert(connector.id.length > 0, 'Connector.id must be set');
  assert(Array.isArray(connector.tools()), 'Connector.tools must return tools');
  expectOk(await connector.limits(CONNECTION), 'Connector.limits');
  const changes = expectOk(await connector.changes(CONNECTION, null), 'Connector.changes');
  assert(typeof changes.cursor === 'string' && Array.isArray(changes.items), 'Connector.changes shape');
  expectOk(await connector.health(CONNECTION), 'Connector.health');
};
