import type { ZodType } from 'zod';
import { z } from 'zod';
import { ERROR_STATUS, type ErrorCode } from './errors.ts';
import { id, line, type Mode, o, ref, u } from './schemas-kit.ts';
import { ARTIFACT_KINDS, type ArtifactKind } from './work.ts';

export { line };

const ERROR_CODES = Object.keys(ERROR_STATUS) as [ErrorCode, ...ErrorCode[]];
export const errorCode = () => z.enum(ERROR_CODES);
export const privacyTier = () => z.enum(['public', 'private_no_train']);
export const role = () => z.enum(['owner', 'admin', 'member', 'guest']);
export const approvalStatus = () => z.enum(['pending', 'approved', 'denied', 'expired', 'invalidated']);
export const artifactKind = () => z.enum([...ARTIFACT_KINDS] as [ArtifactKind, ...ArtifactKind[]]);
export const risk = () => z.enum(['read', 'draft', 'change', 'consequential']);
export const trade = () => z.enum(['main', 'web', 'code', 'numbers', 'writing', 'people']);
export const momentKind = () =>
  z.enum(['opened', 'asked', 'changed', 'event_soon', 'arriving', 'something_broke', 'ready', 'day_over']);
export const runState = () => z.enum(['queued', 'working', 'needs_you', 'paused', 'done', 'failed', 'stopped']);
export const taskStatus = () => z.enum(['suggested', 'working', 'needs_input', 'ready_for_review', 'resolved', 'failed']);
export const handKind = () =>
  z.enum(['sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t2', 'browser_t3', 'companion_local']);

export const author = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('person'), id: id<'user'>() }),
    o(m, { kind: z.literal('agent'), id: id<'agent'>(), helperId: id<'helper'>().optional(), for: id<'user'>().optional() }),
    o(m, { kind: z.literal('guest'), name: z.string() }),
  ]);

export const messagePart = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('text'), text: z.string() }),
    o(m, { kind: z.literal('did'), line: line(m), seconds: z.number() }),
    o(m, { kind: z.literal('item'), ref: ref() }),
    o(m, { kind: z.literal('approval'), approvalId: id<'approval'>() }),
    o(m, { kind: z.literal('receipt'), line: line(m), at: z.number() }),
  ]);

export const chatMessage = (m: Mode): ZodType =>
  o(m, {
    id: id<'message'>(), author: author(m), parts: z.array(messagePart(m)),
    state: z.enum(['streaming', 'complete', 'stopped', 'failed', 'removed']),
    turnId: id<'turn'>().optional(), modelUsed: z.string().optional(), at: z.number(),
    replyTo: id<'message'>().optional(),
    reactions: z.array(o(m, { mark: z.string(), by: z.array(id<'user'>()) })).optional(),
  });

export const taskStep = (m: Mode): ZodType =>
  o(m, { title: z.string(), found: z.string().optional(), state: z.enum(['open', 'now', 'done', 'dropped']) });

export const taskQuestion = (m: Mode): ZodType =>
  o(m, {
    id: id<'question'>(), question: z.string(),
    options: z.array(o(m, { label: z.string(), detail: z.string().optional() })),
    recommended: z.number().optional(),
  });

export const task = (m: Mode): ZodType =>
  o(m, {
    id: id<'task'>(), title: z.string(), summary: z.string().optional(), status: taskStatus(),
    helperId: id<'helper'>().optional(),
    startedBy: u([
      o(m, { kind: z.literal('person'), id: id<'user'>() }),
      o(m, { kind: z.literal('watch'), id: id<'watch'>() }),
      o(m, { kind: z.literal('agent') }),
    ]),
    line: line(m).optional(),
    waitingOn: o(m, { who: z.string(), since: z.number() }).optional(),
    reconciliation: z.enum(['pending', 'resolved', 'rolled_back']).optional(),
    unclear: o(m, { turnId: id<'turn'>(), tool: z.string(), question: z.string(), lookAt: z.string().optional() }).optional(),
    steps: z.array(taskStep(m)), question: taskQuestion(m).optional(), approvalId: id<'approval'>().optional(),
    results: z.array(ref()),
    notes: z.array(o(m, { by: id<'helper'>(), at: z.number(), text: z.string() })),
    repeats: o(m, { watchId: id<'watch'>(), words: z.string() }).optional(),
    spentUsd: z.number(), capUsd: z.number().optional(), createdAt: z.number(), updatedAt: z.number(),
    dueAt: z.number().optional(),
    suggestion: o(m, { why: z.string(), because: z.string().optional(), from: ref(), would: z.array(z.string()) }).optional(),
  });

export const taskCounts = (m: Mode): ZodType => o(m, { open: z.number(), needYou: z.number() });

export const helper = (m: Mode): ZodType =>
  o(m, {
    id: id<'helper'>(), owner: u([id<'user'>(), z.literal('everyone')]), name: z.string(), trade: trade(), job: z.string(),
    short: z.string(), instructions: z.string(), tools: z.array(z.string()), connections: z.array(id<'connection'>()),
    modelClass: z.enum(['frontier', 'triage', 'vision']), capUsd: z.number(), paused: z.boolean(),
    archivedAt: z.number().optional(),
  });

export const tileFrame = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('steps'), steps: z.array(taskStep(m)) }),
    o(m, {
      kind: z.literal('browser'), imageUrl: z.string(), width: z.number(), height: z.number(),
      pointer: o(m, { x: z.number(), y: z.number() }).optional(), address: z.string(),
    }),
    o(m, {
      kind: z.literal('code'), file: z.string(), hunk: z.string(),
      checks: o(m, { passed: z.number(), total: z.number() }).optional(),
    }),
    o(m, {
      kind: z.literal('sheet'), sheet: z.string(),
      cells: z.array(o(m, { a1: z.string(), value: z.string() })), selection: z.string(),
    }),
    o(m, { kind: z.literal('doc'), title: z.string(), tail: z.string() }),
    o(m, { kind: z.literal('chart'), points: z.array(z.number()), label: z.string(), value: z.string() }),
  ]);

export const helperRun = (m: Mode): ZodType =>
  o(m, {
    id: id<'run'>(), helperId: id<'helper'>(), taskId: id<'task'>(), state: runState(), line: line(m),
    stepsDone: z.number(), stepsTotal: z.number(),
    viewKind: z.enum(['steps', 'browser', 'code', 'sheet', 'doc', 'chart']),
    viewRef: ref().optional(), handId: id<'hand'>().optional(), spentUsd: z.number(), capUsd: z.number(),
    startedAt: z.number().optional(), endedAt: z.number().optional(),
  });

export const watch = (m: Mode): ZodType =>
  o(m, {
    id: id<'watch'>(), kind: z.enum(['morning_brief', 'check_in', 'day_end', 'mail', 'chat', 'calendar', 'code', 'web_page', 'time']),
    title: z.string(), personId: id<'user'>(), helperId: id<'helper'>().optional(), connectionId: id<'connection'>().optional(),
    instruction: z.string(), cron: z.string(), timeZone: z.string(), words: z.string(),
    condition: o(m, {
      of: z.string(), is: z.enum(['under', 'over', 'changed', 'contains']),
      value: u([z.string(), z.number()]).optional(),
    }).optional(),
    config: z.record(z.string(), z.unknown()), dailyModelCalls: z.number(), enabled: z.boolean(),
    nextRunAt: z.number().optional(), lastRunAt: z.number().optional(), lastError: z.string().optional(),
  });

export const anchor = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('doc'), blockId: z.string(), range: z.tuple([z.number(), z.number()]).optional() }),
    o(m, { kind: z.literal('sheet'), sheet: z.string(), a1: z.string() }),
    o(m, { kind: z.literal('slide'), slideId: z.string(), elementId: z.string().optional() }),
    o(m, { kind: z.literal('site'), selector: z.string() }),
    o(m, { kind: z.enum(['design', 'whiteboard']), nodeIds: z.array(z.string()) }),
    o(m, { kind: z.literal('design_system'), token: z.string() }),
    o(m, { kind: z.literal('dashboard'), chartId: z.string() }),
    o(m, { kind: z.literal('motion'), sceneId: z.string() }),
    o(m, { kind: z.literal('code'), path: z.string(), lines: z.tuple([z.number(), z.number()]) }),
    o(m, { kind: z.literal('file'), page: z.number().optional(), box: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional() }),
  ]);

export const artifact = (m: Mode): ZodType =>
  o(m, {
    id: id<'artifact'>(), kind: artifactKind(), title: z.string(), hash: z.string(), version: z.number(),
    privacy: privacyTier(), producer: id<'turn'>().optional(), madeBy: z.string(), mime: z.string().optional(),
    bytes: z.number().optional(), publishedUrl: z.string().optional(), pinned: z.boolean(), updatedAt: z.number(),
  });

export const artifactVersion = (m: Mode): ZodType =>
  o(m, {
    n: z.number(), hash: z.string(), by: z.string(), at: z.number(), line: z.string().optional(),
    restoredFrom: z.number().optional(),
  });

export const artifactComment = (m: Mode): ZodType =>
  o(m, {
    id: id<'comment'>(), artifactId: id<'artifact'>(), version: z.number(), anchor: anchor(m), author: author(m),
    body: z.string(), kind: z.enum(['change', 'comment']), state: z.enum(['open', 'applied', 'dismissed']),
    replyTo: id<'comment'>().optional(), at: z.number(),
  });

export const memoryItem = (m: Mode): ZodType =>
  o(m, {
    id: id<'memory'>(), scope: z.enum(['workspace', 'channel', 'helper']), helperId: id<'helper'>().optional(),
    topic: z.string(), content: z.string(), isGuess: z.boolean(), source: u([ref(), z.literal('you_said_it')]),
    privacy: privacyTier(), createdAt: z.number(), updatedAt: z.number(),
  });

export const fromData = (m: Mode): ZodType => o(m, { query: z.string(), path: z.string() });

export const screenAction = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('say'), text: z.string() }),
    o(m, { kind: z.literal('open'), ref: ref() }),
    o(m, { kind: z.literal('call'), ref: ref() }),
    o(m, { kind: z.literal('command'), command: z.string().regex(/^[^.]+\.[^.]+$/), args: z.record(z.string(), z.unknown()) }),
  ]);

export const screenButton = (m: Mode): ZodType => o(m, { label: z.string(), action: screenAction(m) });

export const fromRow = (m: Mode): ZodType => o(m, { fromRow: z.string() });

export const rowAction = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('say'), text: z.array(u([z.string(), fromRow(m)])) }),
    o(m, { kind: z.literal('open'), ref: fromRow(m) }),
    o(m, { kind: z.literal('call'), ref: fromRow(m) }),
    o(m, { kind: z.literal('command'), command: z.string().regex(/^[^.]+\.[^.]+$/), args: z.record(z.string(), z.unknown()) }),
  ]);

export const rowButton = (m: Mode): ZodType => o(m, { label: z.string(), action: rowAction(m) });

export const screenPart = (m: Mode): ZodType => {
  const hint = u([z.string(), fromData(m)]);
  return u([
    o(m, {
      part: z.literal('choices'), title: z.string(),
      items: z.array(o(m, {
        id: z.string(), ask: z.string(), hint: hint.optional(),
        options: z.array(o(m, {
          label: z.string(), detail: hint.optional(), picture: ref().optional(), picked: z.boolean().optional(),
        })),
      })),
    }),
    o(m, {
      part: z.literal('who'), ref: ref(), lastWord: fromData(m).optional(), facts: z.array(ref()).optional(),
      button: screenButton(m).optional(),
    }),
    o(m, {
      part: z.literal('table'), title: z.string().optional(), rows: fromData(m),
      columns: z.array(o(m, { label: z.string(), path: z.string(), as: z.enum(['text', 'money', 'when', 'who', 'state']).optional() })),
      rowButton: rowButton(m).optional(),
    }),
    o(m, {
      part: z.literal('chart'), title: z.string(), rows: fromData(m), x: z.string(), y: z.string(),
      as: z.enum(['bars', 'line', 'share']), note: z.string().optional(),
    }),
    o(m, { part: z.literal('number'), label: z.string(), value: fromData(m), compare: fromData(m).optional() }),
    o(m, {
      part: z.literal('check_list'), title: z.string(),
      items: z.array(o(m, { id: z.string(), text: z.string(), detail: z.string().optional(), from: ref() })),
    }),
    o(m, {
      part: z.literal('list'), title: z.string(),
      items: z.array(o(m, { ref: ref(), line: z.string().optional(), button: screenButton(m).optional() })),
    }),
    o(m, { part: z.literal('done_list'), refs: z.array(ref()) }),
    o(m, { part: z.literal('before_after'), before: ref(), after: ref(), change: ref().optional() }),
    o(m, { part: z.literal('way'), to: ref(), buttons: z.array(screenButton(m)) }),
    o(m, { part: z.literal('next'), label: z.string(), ref: ref(), text: z.string().optional() }),
    o(m, { part: z.literal('file'), ref: ref() }),
    o(m, { part: z.literal('item'), ref: ref(), button: screenButton(m).optional() }),
    o(m, {
      part: z.literal('note'), trade: trade(), text: z.string(), from: ref().optional(), button: screenButton(m).optional(),
    }),
    o(m, { part: z.literal('yes'), approvalId: id<'approval'>() }),
    o(m, { part: z.literal('working') }),
  ]);
};

export const momentReason = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('opened') }),
    o(m, { kind: z.literal('asked'), text: z.string() }),
    o(m, { kind: z.literal('changed'), screen: id<'live_screen'>(), text: z.string() }),
    o(m, { kind: z.literal('event_soon'), event: ref(), minutes: z.number() }),
    o(m, { kind: z.literal('arriving'), event: ref(), minutes: z.number() }),
    o(m, { kind: z.literal('something_broke'), ref: ref() }),
    o(m, { kind: z.literal('ready'), task: id<'task'>() }),
    o(m, { kind: z.literal('day_over') }),
  ]);

export const openScreenWhy = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('opened') }),
    o(m, { kind: z.literal('asked'), text: z.string() }),
    o(m, { kind: z.literal('arriving'), event: ref(), minutes: z.number() }),
  ]);

export const screenQuery = (m: Mode): ZodType =>
  o(m, { command: z.string().regex(/^[^.]+\.[^.]+$/), args: z.record(z.string(), z.unknown()) });

export const liveScreen = (m: Mode): ZodType =>
  o(m, {
    id: id<'live_screen'>(), catalog: z.string(), why: momentKind(), title: z.string(), line: z.string().optional(),
    queries: z.record(z.string(), screenQuery(m)),
    parts: z.array(o(m, { id: z.string(), size: z.enum(['main', 'side']), body: screenPart(m) })),
    chips: z.array(z.string()), madeFrom: z.array(o(m, { text: z.string(), ref: ref() })),
    picks: z.record(z.string(), z.record(z.string(), u([z.number(), z.literal(true)]))),
    privacy: privacyTier(), madeBy: z.enum(['rules', 'model']), madeAt: z.number(), kept: z.boolean(),
    route: z.string().optional(), previousId: id<'live_screen'>().optional(),
    lastChange: o(m, { text: z.string() }).optional(),
  });

export const habit = (m: Mode): ZodType =>
  o(m, {
    id: id<'habit'>(), why: momentKind(), rule: z.enum(['always', 'never', 'only_when_asked']),
    about: ref().optional(), text: z.string(), saidAt: z.number(),
  });

export const cardModel = (m: Mode): ZodType =>
  o(m, {
    ref: ref(), title: z.string(), lines: z.array(z.string()), picture: z.string().optional(),
    state: o(m, { words: z.string(), tone: z.enum(['quiet', 'working', 'needs_you', 'good', 'bad']) }).optional(),
    buttons: z.array(screenButton(m)),
  });

export const recipient = (m: Mode): ZodType =>
  o(m, { address: z.string(), as: z.enum(['to', 'cc', 'bcc']) });

export const actEffect = (m: Mode): ZodType =>
  o(m, {
    yesLabel: z.string(), destination: z.string(),
    account: o(m, { connectionId: id<'connection'>(), label: z.string() }).optional(),
    recipients: z.array(recipient(m)),
    files: z.array(o(m, { name: z.string(), bytes: z.number(), ref: ref() })),
    subject: z.string().optional(), body: z.string().optional(),
    changes: z.array(o(m, { what: z.string(), from: z.string().optional(), to: z.string() })).optional(),
    unusual: z.string().optional(), holdsPrivate: z.boolean().optional(),
    deadline: o(m, { at: z.number(), why: z.string() }).optional(),
  });

export const askedBy = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('turn'), id: id<'turn'>() }),
    o(m, { kind: z.literal('person'), id: id<'user'>() }),
    o(m, { kind: z.enum(['workflow', 'api', 'block', 'agent']), id: z.string() }),
  ]);

export const approval = (m: Mode): ZodType =>
  o(m, {
    ...(actEffect(m) as unknown as z.ZodObject<Record<string, ZodType>>).shape,
    id: id<'approval'>(), askedBy: askedBy(m), taskId: id<'task'>().optional(), turnId: id<'turn'>().optional(),
    title: line(m), tool: z.string(), toolVersion: z.string(), args: z.unknown(), argsHash: z.string(),
    recommendation: z.string().optional(), standingAllowed: z.boolean(), status: approvalStatus(),
    expiresAt: z.number(), replaces: id<'approval'>().optional(), replacedBy: id<'approval'>().optional(),
    decidedBy: id<'user'>().optional(), decidedAt: z.number().optional(),
    decidedOn: z.enum(['web', 'phone', 'desktop', 'chat_app']).optional(),
    act: o(m, { turnId: id<'turn'>(), state: z.enum(['running', 'done', 'failed', 'unclear']), at: z.number() }).optional(),
  });

export const standingRule = (m: Mode): ZodType =>
  o(m, { id: z.string(), tool: z.string(), scope: z.string(), createdBy: id<'user'>(), createdAt: z.number() });

export const screenPicture = (m: Mode): ZodType =>
  o(m, {
    n: z.number(), at: z.number(), width: z.number(), height: z.number(), data: z.string(),
    box: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
    pointer: o(m, { x: z.number(), y: z.number() }).optional(),
  });

export const handInput = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('move'), x: z.number(), y: z.number() }),
    o(m, { kind: z.literal('button'), x: z.number(), y: z.number(), button: z.enum(['left', 'right', 'middle']), down: z.boolean() }),
    o(m, { kind: z.literal('scroll'), x: z.number(), y: z.number(), dx: z.number(), dy: z.number() }),
    o(m, { kind: z.literal('key'), key: z.string(), down: z.boolean() }),
    o(m, { kind: z.literal('text'), text: z.string() }),
  ]);

export const pictureSignal = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('offer'), sdp: z.string() }),
    o(m, { kind: z.literal('answer'), sdp: z.string() }),
    o(m, { kind: z.literal('candidate'), candidate: z.string(), line: z.number().nullable() }),
  ]);

export const handFrame = (m: Mode): ZodType =>
  u([
    o(m, { kind: z.literal('picture'), picture: screenPicture(m) }),
    o(m, { kind: z.literal('covered'), by: id<'user'>(), at: z.number() }),
    o(m, { kind: z.literal('stopped'), at: z.number() }),
  ]);

export const takeover = (m: Mode): ZodType =>
  o(m, {
    id: id<'takeover'>(), handId: id<'hand'>(), state: z.enum(['asked', 'active', 'released', 'expired']),
    reason: z.enum(['captcha', '2fa', 'login', 'payment', 'user_asked']),
    heldBy: id<'user'>().optional(), expiresAt: z.number(),
    changed: z.array(o(m, { path: z.string(), kind: z.enum(['new', 'changed', 'removed']) })),
  });

export const computerFile = (m: Mode): ZodType =>
  o(m, {
    path: z.string(), kind: z.enum(['file', 'folder', 'link']), bytes: z.number(),
    changed: u([o(m, { added: z.number(), removed: z.number() }), z.literal('new')]).optional(),
  });

export const terminalTab = (m: Mode): ZodType =>
  o(m, { id: z.string(), name: z.string(), by: z.enum(['helper', 'person']), open: z.boolean(), exitCode: z.number().optional() });

export const computer = (m: Mode): ZodType =>
  o(m, {
    handId: id<'hand'>(), place: z.enum(['task', 'browser', 'kept', 'own']), kind: handKind(), name: z.string(),
    state: u([z.enum(['starting', 'running', 'stopped', 'destroyed']), z.literal('away')]), paused: z.boolean(),
    helperId: id<'helper'>().optional(), taskId: id<'task'>().optional(), runId: id<'run'>().optional(),
    doing: z.string().optional(),
    size: o(m, { cores: z.number(), memoryBytes: z.number(), diskBytes: z.number() }).optional(),
    load: o(m, { cpuShare: z.number(), memoryBytes: z.number(), diskBytes: z.number(), at: z.number() }).optional(),
    startedAt: z.number().optional(),
    lastUsed: o(m, { at: z.number(), by: u([id<'helper'>(), id<'user'>()]) }).optional(),
    spentUsd: z.number(), stopsWhen: z.string().optional(),
    running: z.array(o(m, { name: z.string(), line: line(m), port: z.number().optional() })),
    control: takeover(m).optional(),
    allowed: o(m, {
      deviceId: id<'device'>(), folders: z.array(z.string()), models: z.boolean(), screen: z.boolean(),
      apps: z.array(z.string()),
    }).optional(),
  });

/** Anything that has no shape of its own yet, or a field the contract leaves as `unknown`. */
export const anything = (): ZodType => z.unknown();
