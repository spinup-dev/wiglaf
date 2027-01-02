import {
  argsHash,
  COMMANDS,
  type HarnessProfile,
  type ModelCandidate,
  type ModelCatalog,
  type ModelChunk,
  type ModelMessage,
  type ModelRouter,
  type PolicyGate,
  type PolicyInput,
  type PromptBuilder,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { sampleEffect, USER, WS } from './samples.ts';

const samplePolicyInput = (tool: string, risk: PolicyInput['risk']): PolicyInput => ({
  tool,
  toolVersion: '1',
  args: {},
  argsHash: '0'.repeat(64),
  risk,
  effect: sampleEffect(),
  personsWords: '',
  taint: 'private_no_train',
  knownAddresses: [],
});

const ownRisk = (tool: string): string | undefined => Object.entries(COMMANDS).find(([id]) => id === tool)?.[1].risk;

/** The risk of our own list wins over a milder one that the caller names. */
export const fakePolicyGate = (): PolicyGate => ({
  decide: async ({ tool, risk }) =>
    risk === 'consequential' || ownRisk(tool) === 'consequential'
      ? { kind: 'ask', reason: 'Consequential acts need a yes', standingAllowed: false }
      : { kind: 'allow' },
});

export const policyGateSuite: PortSuite<PolicyGate> = async (make) => {
  const gate = await make();
  const allowed = await gate.decide(samplePolicyInput('tasks.list', 'read'));
  assert(allowed.kind === 'allow', 'PolicyGate.decide must allow a read');
  const asked = await gate.decide(samplePolicyInput('mail.send', 'consequential'));
  assert(
    asked.kind === 'ask' && !asked.standingAllowed,
    'PolicyGate.decide must ask before an act that leaves, each time',
  );
  const claimed = await gate.decide(samplePolicyInput('mail.send', 'read'));
  assert(claimed.kind !== 'allow', "PolicyGate.decide must not believe a tool's own milder risk");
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

type Built = Parameters<PromptBuilder['build']>[0];
/** What doesn't change from turn to turn stands first, so the provider can keep it. */
const standingOf = ({ instructions, memory, plan }: Built): ModelMessage[] => {
  const lines = [instructions, ...memory.map(({ content }) => content), ...(plan === undefined ? [] : [plan])];
  const content = lines.filter(Boolean).join('\n');
  return content ? [{ role: 'system', content }] : [];
};

export const fakePromptBuilder = (): PromptBuilder => ({
  build: (p) => ({
    messages: [...standingOf(p), ...p.history, p.message],
    stablePrefixHash: argsHash(p.productId, p.version, [p.fixedTools, p.instructions]),
  }),
  shorten: async (history) => ok(history.slice(-1)),
  outside: (text, from) => `[outside:${from}]\n${text}`,
});

export const promptBuilderSuite: PortSuite<PromptBuilder> = async (make) => {
  const prompt = await make();
  const message: ModelMessage = { role: 'user', content: 'Hello' };
  const p: Built = {
    productId: 'assistant',
    version: '1',
    fixedTools: [],
    instructions: 'Be helpful',
    memory: [],
    plan: 'Ask three venues',
    history: [{ role: 'user', content: 'Earlier' }],
    message,
    language: 'en',
    profile: sampleProfile('fake-model'),
  };
  const built = prompt.build(p);
  const whole = JSON.stringify(built.messages);
  for (const part of ['Be helpful', 'Ask three venues', 'Earlier', 'Hello']) {
    assert(whole.includes(part), `PromptBuilder.build must include "${part}"`);
  }
  const next = prompt.build({ ...p, message: { role: 'user', content: 'Bye' } });
  assert(/^[0-9a-f]{64}$/.test(built.stablePrefixHash), 'PromptBuilder.build must hash the stable prefix');
  assert(
    next.stablePrefixHash === built.stablePrefixHash,
    'PromptBuilder.build must keep the prefix for the next message',
  );
  const shortened = expectOk(await prompt.shorten([message], async () => ok('short')), 'PromptBuilder.shorten');
  assert(shortened.length > 0, 'PromptBuilder.shorten must return messages');
  const wrapped = prompt.outside('hello', 'a page');
  assert(wrapped.includes('hello') && wrapped.includes('a page'), 'PromptBuilder.outside must mark text');
};

export const fakeModelRouter = (): ModelRouter => ({
  stream: async (request) => {
    if (request.messages.length === 0) return fail('BAD_INPUT', 'at least one message is required');
    const chunks: ModelChunk[] = [
      { type: 'text', delta: 'Fake answer' },
      {
        type: 'end',
        usage: { input: 1, cached: 0, output: 2 },
        usd: 0.001,
        model: 'fake-model',
        paidBy: 'house',
      },
    ];
    return ok(
      (async function* (): AsyncGenerator<ModelChunk> {
        for (const chunk of chunks) {
          if (request.signal?.aborted) return;
          yield chunk;
        }
      })(),
    );
  },
});

export const modelRouterSuite: PortSuite<ModelRouter> = async (make) => {
  const router = await make();
  const request: Parameters<ModelRouter['stream']>[0] = {
    taskClass: 'triage',
    sources: [],
    needs: [],
    messages: [{ role: 'user', content: 'Hello' }],
    tools: [],
    stablePrefixHash: '0'.repeat(64),
    maxUsd: 0.1,
  };
  const streamed = expectOk(await router.stream(request), 'ModelRouter.stream');
  const chunks: ModelChunk[] = [];
  for await (const chunk of streamed) chunks.push(chunk);
  assert(chunks.at(-1)?.type === 'end', 'ModelRouter.stream must end with an end chunk');
  expectErr(await router.stream({ ...request, messages: [] }), 'BAD_INPUT', 'ModelRouter.stream without a message');
};
