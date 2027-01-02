// The doors that the engine gets. Those it works with are here, and stricter than those of packages/testkit: they say no, and each call can be the last one.
import { createHash } from 'node:crypto';
import {
  type Access,
  type ActorKey,
  type Artifact,
  argsHash,
  type Budget,
  type Caller,
  type CommandBus,
  type Doors,
  type ErrorCode,
  type HelperRun,
  type Hold,
  type ModelChunk,
  type ModelRequest,
  type ReservationId,
  type Result,
  RIGHTS,
  type Right,
  type RunId,
  type Runs,
  type Tool,
  type ToolBox,
} from '../../../packages/protocol/src/index.ts';
import { fakeDoors } from '../../../packages/testkit/src/index.ts';
import type { AgentFile } from './file.ts';
import { type FakeTool, no, type Outside, ok, type Said, WS } from './outside.ts';
import { HOUR, type Power, takes } from './power.ts';

/** What each call of the model costs. */
export const CALL_USD = 0.01;
const nobody = { yesLabel: 'Do it', destination: 'here', recipients: [], files: [] };

const router = (out: Outside, power: Power): Doors['router'] => {
  const pause = async (signal: AbortSignal | undefined): Promise<'stopped' | 'goes on'> => {
    const stopped = new Promise<void>((done) => signal?.addEventListener('abort', () => done()));
    await (out.modelHeedsStop ? Promise.race([takes(HOUR), stopped]) : takes(HOUR));
    return out.modelHeedsStop && signal?.aborted ? 'stopped' : 'goes on';
  };
  const chunksOf = ({ text = '', calls = [], forAnHour }: Said): { first: ModelChunk[]; rest: ModelChunk[] } => {
    const half = Math.ceil(text.length / 2);
    const asked = calls.map((c, i): ModelChunk => ({ type: 'tool_call', id: `call-${out.asks.length}-${i}`, ...c }));
    const words = (delta: string): ModelChunk[] => (delta ? [{ type: 'text', delta }] : []);
    const usage = { input: 100, cached: 0, output: 20 };
    const end: ModelChunk = { type: 'end', usage, usd: CALL_USD, model: 'fake/open-weight', paidBy: 'house' };
    const last = [...words(text.slice(half)), ...asked, end];
    return forAnHour
      ? { first: words(text.slice(0, half)), rest: last }
      : { first: words(text.slice(0, half)).concat(last), rest: [] };
  };
  async function* say(said: Said, signal: AbortSignal | undefined): AsyncGenerator<ModelChunk> {
    const { first, rest } = chunksOf(said);
    for (const chunk of first) yield await power.use('chunk', () => chunk);
    if (rest.length && (await power.use('chunk', () => pause(signal))) === 'stopped') return;
    for (const chunk of rest) yield await power.use('chunk', () => chunk);
  }
  const stream = (request: ModelRequest) => {
    out.asks.push({ ...request, messages: [...request.messages] });
    out.order.push('model');
    return ok(say(out.script(request), request.signal));
  };
  return { stream: (request) => power.use('model', () => stream(request)) };
};

const toolBox = (out: Outside, power: Power): ToolBox => {
  const schemaOf = (name: string) => ({ name, description: `The fake ${name}`, inputSchema: { type: 'object' } });
  const toolFor = (fake: FakeTool, caller: Caller): Tool => ({
    name: fake.name,
    version: '1',
    risk: fake.risk,
    schema: schemaOf(fake.name),
    effect: () => power.use('effect', () => ok(fake.effect ?? { ...nobody, title: fake.name })),
    call: (args, o) =>
      power.use(`tool ${fake.name}`, async () => {
        const call = { tool: fake.name, args, key: o.idempotencyKey, signal: o.signal, caller };
        out.calls.push(call);
        out.order.push(`tool ${fake.name}`);
        const ran = await fake.run(call);
        return ran.ok ? ok({ value: ran.value, sources: [] }) : ran;
      }),
  });
  const get = (name: string, caller: Caller): Result<Tool> => {
    out.callers.push(caller);
    const fake = out.tool(name);
    return fake && (fake.isFor?.(caller) ?? true) ? ok(toolFor(fake, caller)) : no('NOT_FOUND');
  };
  return {
    fixed: () => out.toolNames().map(schemaOf),
    find: () => power.use('tools.find', () => []),
    get: (name, caller) => power.use('tools.get', () => get(name, caller)),
  };
};

/** Runs the act of a card that has its yes, once. Everything else goes through the tool box here, so the bus refuses it. */
const bus = (out: Outside, power: Power, file: AgentFile): CommandBus['run'] => {
  const faultOf = (commandId: string, input: unknown, key: string): ErrorCode | undefined => {
    const sql = "SELECT args_hash AS hash FROM approvals WHERE id = ? AND status = 'approved' AND expires_at > ?";
    const [card] = file.rows<{ hash: string }>(sql, key, Date.now());
    if (!card) return 'NOT_ALLOWED_HERE';
    return card.hash === argsHash(commandId, '1', input) ? undefined : 'APPROVAL_ARGS_MISMATCH';
  };
  const act = async (caller: Caller, commandId: string, input: unknown, key: string): Promise<Result<unknown>> => {
    const fault = faultOf(commandId, input, key);
    const fake = out.tool(commandId);
    if (fault || !fake) return no(fault ?? 'NOT_FOUND');
    const call = { tool: commandId, args: input, key, signal: new AbortController().signal, caller };
    out.calls.push(call);
    out.order.push(`tool ${commandId}`);
    return fake.run(call);
  };
  return (caller, commandId, input, key) =>
    power.use(`bus ${commandId}`, async () => {
      const answer = out.done.get(key) ?? (await act(caller, commandId, input, key));
      if (answer.ok) out.done.set(key, answer);
      return answer.ok ? { kind: 'done', output: answer.value } : { kind: 'failed', error: answer.error };
    });
};

const budget = (out: Outside, power: Power): Budget => {
  let holds = 0;
  const holdOf = (id: ReservationId): Hold => ({
    id,
    settle: (spent) =>
      power.use('settle', () => {
        out.money.push({ what: 'settle', id, usd: spent.usd });
        out.order.push('settle');
        return ok(undefined);
      }),
    extend: () => power.use('extend', () => ok(undefined)),
    free: () => power.use('free', () => void out.money.push({ what: 'free', id })),
  });
  const hold: Budget['hold'] = (what, usd) =>
    power.use('hold', () => {
      holds += 1;
      const full = out.funds(what, holds);
      if (full) return { ok: false, error: full };
      const id = out.nextId() as ReservationId;
      out.money.push({ what: 'hold', id, usd, for: what });
      out.order.push('hold');
      return ok(holdOf(id));
    });
  const within: Budget['within'] = async (what, usd, work) => {
    const held = await hold(what, usd);
    if (!held.ok) return held;
    const { value, spent } = await work();
    const settled = await held.value.settle(spent);
    return settled.ok ? ok(value) : settled;
  };
  return {
    hold,
    within,
    takeUnits: () => power.use('takeUnits', () => ok({ left: null })),
    recordOwnUse: () => power.use('recordOwnUse', () => undefined),
  };
};

/** Each row stands in `helper_runs`, as the real one writes it. A helper works on until it's told to stop. */
const runs = (out: Outside, power: Power, file: AgentFile): Runs => {
  const start: Runs['start'] = (p) =>
    power.use('runs.start', () => {
      const id = out.nextId() as RunId;
      const helperId = p.helperId ?? ('0194a000-0000-7000-8000-00000000c001' as HelperRun['helperId']);
      const row = { id, helper_id: helperId, task_id: p.taskId, job: p.job, state: 'working', cap_usd: p.capUsd };
      file.add('helper_runs', { ...row, started_at: Date.now() });
      const seen = { line: '', stepsDone: 0, stepsTotal: 0, viewKind: 'steps', spentUsd: 0, capUsd: p.capUsd } as const;
      return ok({ id, helperId, taskId: p.taskId, state: 'working', ...seen });
    });
  const control: Runs['control'] = (id, to) =>
    power.use(`runs.control ${to}`, () => {
      const state = { pause: 'paused', continue: 'working', stop: 'stopped' }[to];
      file.set('UPDATE helper_runs SET state = ?, ended_at = ? WHERE id = ?', state, Date.now(), id);
      return ok(undefined);
    });
  return { start, control, tell: async () => ok(undefined), watch: () => {}, frame: () => {} };
};

const access = (out: Outside, power: Power): Access => {
  const ownerOf = (on: string | ActorKey): string | undefined =>
    typeof on === 'string' ? out.owned.get(on as never) : on[2];
  /** An agent never approves, and never grants. */
  const has = ({ by, role }: Caller, right: Right): boolean =>
    RIGHTS[right][role] !== 'no' && (by.kind === 'person' || right === 'use');
  return {
    require: (caller, right, on) =>
      power.use('access', () => {
        const owner = on && ownerOf(on);
        if (caller.workspaceId !== WS || (owner && !out.sees(caller, owner))) return no('NOT_FOUND');
        return has(caller, right) ? ok(undefined) : no('NOT_ALLOWED');
      }),
    shut: async () => {},
  };
};

const store = (out: Outside, power: Power): Doors['store'] => ({
  put: (ws, body) =>
    power.use('store.put', () => {
      const hash = createHash('sha256').update(body).digest('hex');
      out.files.set(`${ws}/${hash}`, body.slice());
      return { key: `${ws}/${hash}`, hash };
    }),
  get: (_ws, key) =>
    power.use('store.get', () => {
      const body = out.files.get(key);
      return body ? ok(body.slice()) : no('NOT_FOUND');
    }),
  signedUrl: async () => 'https://files.example/once',
  delete: (_ws, key) => power.use('store.delete', () => void out.files.delete(key)),
  deleteAll: async () => ({ deleted: 0 }),
});

/** It gives a file to whoever asks: nobody tells this door who that is, so whether they may has to be asked before. */
const filesOf = (out: Outside, power: Power, others: Doors['files']): Doors['files'] => ({
  ...others,
  read: (ref) =>
    power.use('files.read', () => {
      const text = out.bodies.get(ref);
      if (text === undefined) return no('NOT_FOUND');
      const hash = createHash('sha256').update(text).digest('hex');
      const id = ref.split('/').at(-1) as Artifact['id'];
      const made = { version: 1, privacy: 'private_no_train', madeBy: 'Meera', pinned: false, updatedAt: 0 } as const;
      return ok({
        body: new TextEncoder().encode(text),
        hash,
        artifact: { id, kind: 'file', title: text, hash, ...made },
      });
    }),
});

const gate = (out: Outside, power: Power): Doors['gate'] => ({
  decide: (input) =>
    power.use('gate', () => {
      out.gateInputs.push(input);
      const asks = { kind: 'ask', reason: 'It leaves', standingAllowed: false } as const;
      return input.risk === 'consequential' ? asks : { kind: 'allow' };
    }),
});

const roomy = { compactAt: 1e9, planFirst: false, strictToolSchema: false, needsChecker: false, maxToolCalls: 1e6 };
const catalog: Doors['catalog'] = {
  candidates: async () => [
    {
      id: 'fake/open-weight',
      provider: 'fake',
      model: 'open-weight',
      noTrain: true,
      paidBy: 'house',
      capabilities: ['tools', 'json', 'ctx_256k'],
      usdPerMillion: { input: 1, cachedInput: 0.1, output: 2 },
    },
  ],
  profile: (id) => ({ id, ...roomy }),
  refresh: async () => ok({ models: 1 }),
};
const prompt: Doors['prompt'] = {
  build: (p) => ({
    messages: [{ role: 'system', content: p.instructions }, ...p.history, p.message],
    stablePrefixHash: '0'.repeat(64),
  }),
  shorten: async (history) => ok(history),
  outside: (text, from) => `[from ${from}] ${text}`,
};

/** Every computer is stopped, and none starts. */
const hands = (out: Outside, real: Doors['hands']): Doors['hands'] => {
  const stopped = async (): Promise<Result<never>> => {
    out.hands += 1;
    return no('PROVIDER_DOWN');
  };
  return { ...real, take: stopped, again: stopped, handOver: stopped, used: stopped };
};

export const doorsOf = (out: Outside, file: AgentFile, power: Power): Doors => {
  const others = fakeDoors();
  return {
    ...others,
    access: access(out, power),
    budget: budget(out, power),
    bus: { run: bus(out, power, file), list: () => [] },
    catalog,
    files: filesOf(out, power, others.files),
    gate: gate(out, power),
    hands: hands(out, others.hands),
    prompt,
    router: router(out, power),
    runs: runs(out, power, file),
    store: store(out, power),
    tools: toolBox(out, power),
  };
};
