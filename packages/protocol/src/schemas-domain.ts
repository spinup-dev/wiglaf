import type { ZodType } from 'zod';
import { z } from 'zod';
import { anchor, approval, artifactKind, cardModel, helper, helperRun, line, privacyTier, recipient, risk, role, task, taskCounts, taskStep, watch } from './schemas-core.ts';
import { id, type Mode, o, omitSchema, pageSchema, ref, u } from './schemas-kit.ts';

export const chat = (m: Mode): ZodType =>
  o(m, { id: id<'channel'>(), agentId: id<'agent'>(), kind: z.enum(['main', 'temporary']), title: z.string(), endsAt: z.number().optional() });

export const brief = (m: Mode): ZodType =>
  o(m, {
    day: z.string(), title: z.string(), line: z.string(),
    items: z.array(o(m, { id: z.string(), text: z.string(), detail: z.string().optional(), from: ref(), card: cardModel(m).optional(), done: z.boolean() })),
    late: z.number().optional(), madeAt: z.number(),
  });

export const today = (m: Mode): ZodType =>
  o(m, {
    brief: u([brief(m), z.null()]), waiting: z.array(approval(m)), unclear: z.array(task(m)),
    toDecide: z.array(task(m)), runs: z.array(helperRun(m)), moreRuns: z.number(), counts: taskCounts(m),
    spentToday: z.number(), dayCap: z.number(),
  });

export const dayItem = (m: Mode): ZodType =>
  o(m, {
    ref: ref(), title: z.string(), from: z.number(), until: z.number(), kind: z.enum(['event', 'run']),
    helperId: id<'helper'>().optional(), line: line(m).optional(),
    state: z.enum(['done', 'now', 'next', 'asks_first']).optional(),
  });

export const helperPlan = (m: Mode): ZodType =>
  o(m, {
    helper: omitSchema(m, helper(m), ['id', 'owner', 'paused']),
    why: z.record(z.string(), z.string()),
    when: omitSchema(m, watch(m), ['id', 'enabled']).optional(),
  });

export const foundItem = (m: Mode): ZodType =>
  o(m, { ref: ref(), title: z.string(), line: z.string(), kind: z.enum(['message', 'file', 'row', 'record', 'task', 'page']) });

export const found = (m: Mode): ZodType =>
  o(m, {
    best: foundItem(m).optional(), items: z.array(foundItem(m)),
    commands: z.array(o(m, { command: z.string(), label: z.string() })),
  });

export const whatItDoes = (m: Mode): ZodType => o(m, { what: z.string(), risk: risk(), alone: z.boolean() });

export const channel = (m: Mode): ZodType =>
  o(m, {
    id: id<'agent'>(), name: z.string(), purpose: z.string(), who: z.enum(['only_me', 'people']), instructions: z.string(),
    guests: z.boolean(), speaks: z.enum(['mentioned', 'when_useful']),
    people: z.array(o(m, { id: id<'user'>(), name: z.string() })), helpers: z.array(helper(m)),
    files: z.array(ref()), unread: z.number(), updatedAt: z.number(),
  });

export const libraryItem = (m: Mode): ZodType =>
  o(m, {
    ref: ref(), title: z.string(), kind: u([artifactKind(), z.enum(['page', 'record'])]), line: z.string().optional(),
    madeBy: z.string().optional(), thumbUrl: z.string().optional(), liveUrl: z.string().optional(), updatedAt: z.number(),
  });

export const shareWith = (m: Mode): ZodType =>
  u([
    o(m, { people: z.array(id<'user'>()) }),
    o(m, { channel: id<'agent'>() }),
    z.literal('workspace'),
    z.literal('anyone_with_the_link'),
  ]);

export const exportAs = () =>
  z.enum(['docx', 'pdf', 'md', 'xlsx', 'csv', 'pptx', 'svg', 'png', 'html', 'mp4', 'gif', 'zip', 'original']);

export const proposedChange = (m: Mode): ZodType =>
  o(m, { commentId: id<'comment'>(), anchor: anchor(m), before: z.string(), after: z.string() });

export const docOp = (m: Mode): ZodType =>
  u([
    o(m, { op: z.literal('insert'), after: z.string().nullable(), blocks: z.array(z.unknown()) }),
    o(m, { op: z.literal('replace'), blockId: z.string(), block: z.unknown() }),
    o(m, { op: z.literal('remove'), blockId: z.string() }),
  ]);

export const cellValue = (): ZodType => u([z.string(), z.number(), z.boolean(), z.null()]);

// NodeOp.put.node is `{ id: string } & Record<string, unknown>`: an id is required, other keys are open data.
const isNode = (value: unknown): value is { id: string } & Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.hasOwn(value, 'id') &&
  typeof (value as Record<string, unknown>).id === 'string';

export const nodeOp = (m: Mode): ZodType =>
  u([
    o(m, { op: z.literal('put'), node: z.custom<{ id: string } & Record<string, unknown>>(isNode) }),
    o(m, { op: z.literal('remove'), id: z.string() }),
  ]);

export const codeChange = (m: Mode): ZodType =>
  o(m, {
    taskId: id<'task'>(), repo: z.string(), branch: z.string(), handId: id<'hand'>().optional(), line: z.string(),
    files: z.array(o(m, { path: z.string(), added: z.number(), removed: z.number(), isNew: z.boolean() })),
    added: z.number(), removed: z.number(),
    checks: o(m, { state: z.enum(['none', 'running', 'passed', 'failed']), passed: z.number(), total: z.number(), at: z.number().optional() }),
    steps: z.array(taskStep(m)),
    pullRequest: o(m, { number: z.number(), url: z.string(), state: z.enum(['open', 'merged', 'closed']) }).optional(),
  });

export const field = (m: Mode): ZodType =>
  o(m, {
    id: z.string(), name: z.string(),
    type: z.enum(['text', 'number', 'money', 'date', 'choice', 'person', 'link', 'file', 'yes_no']),
    options: z.array(z.string()).optional(), agentAccess: z.enum(['write', 'propose', 'read', 'hidden']),
  });

export const recordQuery = (m: Mode): ZodType =>
  o(m, {
    where: z.array(o(m, {
      field: z.string(), is: z.enum(['equal', 'not', 'more', 'less', 'contains', 'empty']),
      value: z.unknown().optional(),
    })).optional(),
    sort: z.array(o(m, { field: z.string(), down: z.boolean() })).optional(),
    groupBy: z.string().optional(),
  });

export const recordView = (m: Mode): ZodType =>
  o(m, { id: z.string(), name: z.string(), kind: z.enum(['table', 'board', 'calendar', 'form']), query: recordQuery(m) });

export const recordRow = (m: Mode): ZodType =>
  o(m, {
    id: id<'record'>(), ref: ref(), values: z.record(z.string(), z.unknown()), revision: z.number(), updatedAt: z.number(),
  });

export const base = (m: Mode): ZodType =>
  o(m, {
    id: id<'base'>(), name: z.string(), template: z.string().optional(),
    tables: z.array(o(m, { id: z.string(), name: z.string(), fields: z.array(field(m)), views: z.array(recordView(m)) })),
  });

export const modelSource = () => z.enum(['house', 'free', 'computer']);

export const settings = (m: Mode): ZodType =>
  o(m, {
    language: z.enum(['en', 'hi']), timeZone: z.string(), theme: z.enum(['system', 'light', 'dark']),
    brief: o(m, { at: z.string(), days: z.array(z.number()) }).nullable(),
    quiet: o(m, { from: z.string(), until: z.string() }).nullable(),
    checkIns: z.enum(['off', 'twice', 'two_hours']),
    dayEnd: o(m, { at: z.string(), days: z.array(z.number()) }).nullable(),
    notifyVia: z.array(z.enum(['web_push', 'phone', 'email'])), notifyReady: z.enum(['mine', 'all', 'off']),
    suggestTasks: z.boolean(), liveScreens: z.boolean(), sharePlace: z.boolean().nullable(),
    pinnedBlocks: z.array(z.string()), modelSources: z.array(modelSource()), modelsOff: z.array(z.string()),
    memoryOn: z.boolean(), habitsOn: z.boolean(), helpImprove: z.boolean(),
  });

export const modelKey = (m: Mode): ZodType =>
  o(m, {
    id: id<'model_key'>(), provider: z.string(), baseUrl: z.string().optional(), mine: z.boolean(), shared: z.boolean(),
    noTrain: z.boolean(), works: z.boolean(), checkedAt: z.number().optional(), createdAt: z.number(),
  });

export const models = (m: Mode): ZodType =>
  o(m, {
    sources: z.array(o(m, {
      source: modelSource(), on: z.boolean(), line: line(m), shareToday: z.number(),
      models: z.array(o(m, { id: z.string(), name: z.string(), on: z.boolean() })),
    })),
    keys: z.array(modelKey(m)),
    helpers: z.array(o(m, { helperId: id<'helper'>(), order: z.array(modelSource()) })),
  });

export const computerAllowed = (m: Mode): ZodType =>
  o(m, {
    deviceId: id<'device'>(), folders: z.array(z.string()), models: z.boolean(), screen: z.boolean(),
    apps: z.array(z.string()),
  });

export const companyRules = (m: Mode): ZodType =>
  o(m, {
    freeModels: z.boolean(), publicApps: z.boolean(), membersMayAddTools: z.boolean(), liveScreens: z.boolean(),
    connections: u([z.array(z.string()), z.literal('all')]),
  });

export const libraryItemKind = (): ZodType => u([artifactKind(), z.enum(['page', 'record'])]);

export const connectionShape = (m: Mode) => ({
  id: id<'connection'>(), provider: z.string(), name: z.string(), accountLabel: z.string(), line: line(m).optional(),
  status: z.enum(['active', 'signed_out', 'off']), statusSince: z.number(), lastUsedAt: z.number().optional(),
  createdAt: z.number(), privacy: privacyTier(), allowFree: z.boolean(), visibility: z.enum(['private', 'workspace']),
  iconUrl: z.string().optional(),
});

export const connection = (m: Mode): ZodType => o(m, connectionShape(m));

export const connectionDetail = (m: Mode): ZodType =>
  o(m, {
    ...connectionShape(m), alone: z.array(line(m)), asks: z.array(line(m)),
    helpers: z.array(o(m, { id: u([id<'helper'>(), z.literal('main')]), may: z.enum(['read', 'ask']) })),
    recent: z.array(o(m, { line: line(m), at: z.number() })),
    limits: z.array(o(m, { id: z.string(), label: line(m), on: z.boolean() })),
  });

export const catalogItem = (m: Mode): ZodType =>
  o(m, {
    id: z.string(), kind: z.enum(['skill', 'plugin', 'mcp_connector', 'agent_template', 'artifact_template']),
    name: z.string(), line: z.string(), by: z.string(), version: z.string(),
    trust: z.enum(['verified', 'community', 'unverified']), installed: z.boolean(), iconUrl: z.string().optional(),
    asksFor: z.array(o(m, { id: z.string(), why: z.string(), asks: z.enum(['never', 'always']) })).optional(),
    connectsTo: z.array(z.string()).optional(),
  });

export const member = (m: Mode): ZodType =>
  o(m, {
    id: id<'user'>(), name: z.string(), email: z.string(), role: role(), imageUrl: z.string().optional(),
    monthCapUsd: z.number().optional(), spentUsd: z.number().optional(), lastSeenAt: z.number().optional(),
  });

export const invitation = (m: Mode): ZodType =>
  o(m, {
    id: id<'invitation'>(), email: z.string(), role: z.enum(['admin', 'member', 'guest']),
    channel: id<'agent'>().optional(), invitedBy: id<'user'>(), expiresAt: z.number(),
  });

export const device = (m: Mode): ZodType =>
  o(m, {
    id: id<'device'>(), kind: z.enum(['session', 'passkey', 'phone', 'browser', 'companion', 'extension']),
    name: z.string(), line: line(m).optional(), here: z.boolean(), lastSeenAt: z.number().optional(),
  });

export const used = (m: Mode): ZodType => o(m, { used: z.number(), cap: z.number().nullable(), stop: z.number().optional() });

export const usageMonth = (m: Mode): ZodType =>
  o(m, {
    month: z.string(), resetsAt: z.number(),
    models: o(m, { usd: z.number(), cap: z.number(), ownKeysUsd: z.number() }),
    today: o(m, { usd: z.number(), cap: z.number() }), taskCap: z.number(),
    privateMessages: used(m), computerMs: used(m), browserMs: used(m), storageBytes: used(m), madeApps: used(m),
    days: z.array(o(m, { day: z.string(), by: z.array(o(m, { helperId: id<'helper'>().nullable(), usd: z.number() })) })),
    people: z.array(o(m, { id: id<'user'>(), usd: z.number(), cap: z.number().optional() })).optional(),
  });

export const logLine = (m: Mode): ZodType =>
  o(m, {
    seq: z.number(), at: z.number(), what: line(m), why: line(m).optional(),
    kind: z.enum(['sent', 'allowed', 'changed', 'refused', 'signed_in']),
    by: o(m, { type: z.enum(['person', 'agent', 'system']), id: z.string() }),
    onBehalfOf: id<'user'>().optional(), ref: ref().optional(), approvalId: z.string().optional(),
  });

export const company = (m: Mode): ZodType =>
  o(m, {
    domains: z.array(o(m, { domain: z.string(), verifiedAt: z.number().optional(), dns: o(m, { name: z.string(), value: z.string() }) })),
    signIn: o(m, {
      kind: z.enum(['oidc', 'saml']), issuer: z.string(), required: z.boolean(),
      certificates: z.array(o(m, { endsAt: z.number() })),
    }).optional(),
    directory: o(m, {
      lastSyncAt: z.number().optional(),
      groupRoles: z.record(z.string(), z.enum(['admin', 'member'])),
    }).optional(),
    keep: z.array(o(m, { channel: id<'agent'>().optional(), of: z.enum(['chats', 'log']), days: z.number().nullable() })),
    holds: z.array(o(m, { id: z.string(), name: z.string(), people: z.array(id<'user'>()), since: z.number() })),
    leaverChats: z.enum(['keep', 'delete']),
    log: o(m, { to: z.string(), lastSeq: z.number(), failingSince: z.number().optional() }).optional(),
    rules: o(m, {
      freeModels: z.boolean(), publicApps: z.boolean(), membersMayAddTools: z.boolean(), liveScreens: z.boolean(),
      connections: u([z.array(z.string()), z.literal('all')]),
    }),
  });

export const billing = (m: Mode): ZodType =>
  o(m, {
    plan: z.enum(['free', 'pro', 'team', 'company']), seats: z.number(), seatsUsed: z.number(),
    renewsAt: z.number().optional(), status: z.enum(['none', 'trialing', 'active', 'past_due', 'canceled']),
    monthUsd: z.number(), card: o(m, { lastFour: z.string() }).optional(),
    receipts: z.array(o(m, { at: z.number(), usd: z.number(), url: z.string() })),
    trial: o(m, { plan: z.enum(['pro', 'team', 'company']), endsAt: z.number() }).optional(),
  });

export const fromOutside = (m: Mode): ZodType => o(m, { untrusted: z.literal(true), text: z.string(), url: z.string().optional() });
export const toolLine = (m: Mode): ZodType => o(m, { name: z.string(), line: z.string() });
export const fixedFile = (m: Mode): ZodType => o(m, { ref: ref(), hash: z.string() });

export const mailDraft = (m: Mode): ZodType =>
  o(m, {
    connectionId: id<'connection'>(), to: z.array(z.string()), cc: z.array(z.string()), bcc: z.array(z.string()),
    subject: z.string(), body: z.string(), files: z.array(fixedFile(m)), replyTo: z.string().optional(),
  });

export const mailLine = (m: Mode): ZodType =>
  o(m, {
    id: z.string(), connectionId: id<'connection'>(), from: z.string(), subject: z.string(),
    line: z.string(), at: z.number(), needsAnswer: z.boolean(), unread: z.boolean(),
  });

export const calendarEvent = (m: Mode): ZodType =>
  o(m, {
    id: z.string(), connectionId: id<'connection'>(), ref: ref(), title: z.string(), from: z.number(), until: z.number(),
    place: z.string().optional(), people: z.array(z.string()), mine: z.boolean(),
  });

export const fromStep = (m: Mode): ZodType => o(m, { from: z.string() });

export const workflowTest = (m: Mode): ZodType =>
  o(m, {
    of: fromStep(m), is: z.enum(['more', 'less', 'equal', 'contains', 'empty']),
    value: u([z.string(), z.number()]).optional(),
  });

export const workflowTrigger = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('time'), cron: z.string(), timeZone: z.string(), words: z.string() }),
    o(m, { kind: z.literal('event'), event: z.string().regex(/^[^.]+\.[^.]+$/), about: ref().optional() }),
    o(m, { kind: z.literal('press') }),
  ]);

export const workflowStep = (m: Mode): ZodType => {
  const nextKey = 'then';
  const base = { id: z.string(), title: z.string(), line: z.string().optional(), [nextKey]: z.string().nullable() };
  return u([
    o(m, { ...base, kind: z.literal('command'), command: z.string().regex(/^[^.]+\.[^.]+$/), args: z.record(z.string(), z.unknown()) }),
    o(m, {
      ...base, kind: z.literal('helper'), helperId: id<'helper'>(), instruction: z.string(),
      howItSounds: z.string().optional(), uses: z.array(u([ref(), id<'connection'>()])),
      forEach: fromStep(m).optional(),
    }),
    o(m, { ...base, kind: z.literal('split'), test: workflowTest(m), otherwise: z.string().nullable() }),
    o(m, {
      ...base, kind: z.literal('ask'),
      act: o(m, { command: z.string().regex(/^[^.]+\.[^.]+$/), args: fromStep(m) }),
      together: z.boolean(), copies: z.array(recipient(m)).optional(),
    }),
    o(m, { ...base, kind: z.literal('wait'), ms: z.number() }),
  ]);
};

export const workflow = (m: Mode): ZodType =>
  o(m, {
    id: id<'workflow'>(), title: z.string(), version: z.number(), owner: id<'user'>(), trigger: workflowTrigger(m),
    first: z.string(), steps: z.array(workflowStep(m)), enabled: z.boolean(), capUsd: z.number(),
    timesRun: z.number(), lastRunAt: z.number().optional(), updatedAt: z.number(),
  });

export const workflowRun = (m: Mode): ZodType =>
  o(m, {
    id: id<'workflow_run'>(), workflowId: id<'workflow'>(), version: z.number(),
    state: z.enum(['working', 'needs_you', 'done', 'failed', 'stopped']), trial: z.boolean(),
    startedBy: z.enum(['time', 'event', 'press']), taskId: id<'task'>().optional(), spentUsd: z.number(),
    startedAt: z.number(), endedAt: z.number().optional(),
  });

export const workflowStepRun = (m: Mode): ZodType =>
  o(m, {
    runId: id<'workflow_run'>(), stepId: z.string(), item: z.number(),
    state: z.enum(['waiting', 'working', 'needs_you', 'done', 'skipped', 'failed', 'unclear']),
    output: z.unknown().optional(), wouldDo: z.string().optional(), approvalId: id<'approval'>().optional(),
    startedAt: z.number().optional(), endedAt: z.number().optional(),
  });

export const computerStep = (m: Mode): ZodType =>
  o(m, { step: z.number(), at: z.number(), line: line(m), pictureKey: z.string().nullable() });

export const page = pageSchema;
