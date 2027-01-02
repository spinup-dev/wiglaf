// API-3 Every input is checked against its schema, and unknown fields are refused.
import { describe, expect, it } from 'vitest';
import { COMMANDS, type CommandId, schemas } from '../../../packages/protocol/src/index.ts';
import type { Answer } from './http.ts';
import { agentOf, LANTERN } from './people.ts';
import { ALL_COMMANDS } from './registry.ts';
import { codeOf, fileOf, IN_AGENT, IN_LANTERN, PNG, routeCases } from './routes.ts';
import { ALL_IDS, type Chance, chanceFrom, inputFor, pick, spoiled } from './samples.ts';
import { HOUR, makeWorld, openApi, PAGE } from './world.ts';

const ROUNDS = 10_000;
const USABLE = ALL_IDS.filter((id) => COMMANDS[id].usedBy !== 'agent');

// ---------------------------------------------------------------- 10,000 bodies
interface Try {
  path: string;
  /** Exactly what goes over the line. */
  sent: string | Uint8Array;
  /** What the schemas say of it. undefined: they don't say, and then any answer but a 500 is right. */
  fits?: boolean | undefined;
  /** The status when it fits. */
  good: number;
}
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** What goes over the line, and what the other side reads in it: without what's undefined, and with -0 as 0. */
const overTheLine = (value: unknown): { sent: string; body: unknown } => {
  const sent = JSON.stringify(value) ?? 'null';
  return { sent, body: JSON.parse(sent) as unknown };
};

const OWN = ['agent', LANTERN, agentOf('meera')];
const WRONG_KEYS = [
  5,
  'agent',
  [],
  ['agent'],
  ['agent', LANTERN],
  ['nobody', LANTERN, 'x'],
  { 0: 'agent' },
  [[], [], []],
  null,
];
/** The schema takes any number as a limit, and API-5 doesn't. So with an odd one both answers are right. */
const hasOddLimit = (input: unknown): boolean =>
  isObject(input) &&
  typeof input.limit === 'number' &&
  !(Number.isInteger(input.limit) && input.limit >= 1 && input.limit <= 100);
const fitsCommand = (id: CommandId, body: unknown): boolean | undefined => {
  if (!isObject(body)) return false;
  const { actorKey, input, ...more } = body;
  const isKeyRight = !('actorKey' in body) || JSON.stringify(actorKey) === JSON.stringify(OWN);
  const fits = !Object.keys(more).length && isKeyRight && schemas.server.commands[id].input.safeParse(input).success;
  return fits && hasOddLimit(input) ? undefined : fits;
};
const tryCommand = (chance: Chance): Try => {
  const id = pick(chance, USABLE);
  const right = { input: inputFor(id, chance), ...(chance() < 0.2 && { actorKey: OWN }) };
  const ways = [
    () => right,
    () => ({ ...right, input: spoiled(right.input, chance) }),
    () => spoiled(right, chance),
    () => ({ ...right, actorKey: pick(chance, WRONG_KEYS) }),
  ];
  const { sent, body } = overTheLine(pick(chance, ways)());
  const good = COMMANDS[id].risk === 'consequential' ? 202 : 200;
  return { path: `${IN_LANTERN}/commands/${id}`, sent, fits: fitsCommand(id, body), good };
};
/** The body is its message of wire.ts without what the address and the headers say. */
const tryMessage = (chance: Chance): Try => {
  const { sent, body } = overTheLine(
    chance() < 0.4
      ? { text: pick(chance, ['hello', 'नमस्ते']) }
      : spoiled({ text: 'hello', attachments: ['item://docs/doc/1'], mentions: ['@Fixer'] }, chance),
  );
  const message = { ...(isObject(body) ? body : { wrong: 1 }), type: 'send_turn', idempotencyKey: 'k' };
  const isPlain = isObject(body) && !('type' in body) && !('idempotencyKey' in body);
  const fits = isPlain && schemas.server.ClientCommand.safeParse(message).success;
  return { path: `${IN_AGENT}/turns`, sent, fits, good: 202 };
};
const tryOther = (chance: Chance): Try => {
  const card = `${IN_AGENT}/approvals/01KX00000000000000000CARD1`;
  const [path, right] = pick(chance, [
    [`${card}/decide`, { decision: 'approve', argsHash: 'f'.repeat(64) }],
    [`${card}/revise`, { args: { a: 1 } }],
    [`${IN_AGENT}/turns/01KX00000000000000000TURN0/reconcile`, { resolution: 'it_happened' }],
    [`${IN_AGENT}/turns/01KX00000000000000000TURN0/abort`, {}],
    [`${IN_LANTERN}/actor-token`, { actors: [OWN.join('/')] }],
    [`${IN_LANTERN}/connections/google/start`, { again: 'a-connection' }],
  ] as const);
  return { path, sent: overTheLine(spoiled(right, chance)).sent, good: 200 };
};
const DEEP = `${'['.repeat(20_000)}${']'.repeat(20_000)}`;
/** No JSON at all, or JSON that hurts. None of it fits anything. */
const tryNoise = (chance: Chance): Try => {
  const noise = Uint8Array.from({ length: Math.floor(chance() * 200) + 1 }, () => Math.floor(chance() * 256));
  const whole = JSON.stringify({ input: inputFor('tasks.create', chance) });
  const texts = [
    '',
    'null',
    'undefined',
    '{"input":1e999}',
    `{"input":${DEEP}}`,
    DEEP,
    whole.slice(0, Math.floor(chance() * (whole.length - 1))),
    `${whole}x`,
    '{"input":{},"__proto__":{"admin":true}}',
    '{"input":{"__proto__":{"title":"x","start":true}}}',
    '{"input":{"constructor":{"prototype":{}}}}',
  ];
  const sent = chance() < 0.3 ? Buffer.concat([Buffer.from([0xff]), noise]) : pick(chance, texts);
  return { path: `${IN_LANTERN}/commands/tasks.create`, sent, fits: false, good: 200 };
};
const nextTry = (chance: Chance): Try => {
  const which = chance();
  if (which < 0.65) return tryCommand(chance);
  if (which < 0.8) return tryMessage(chance);
  return which < 0.9 ? tryOther(chance) : tryNoise(chance);
};
/** What's wrong with an answer, or nothing. */
const faultOf = ({ fits, good }: Try, answer: Answer): string | undefined => {
  if (answer.status >= 500) return `${answer.status}`;
  if (fits === undefined) return undefined;
  if (fits) return answer.status === good ? undefined : `${answer.status}, and it fits`;
  return answer.status === 400 && codeOf(answer) === 'BAD_INPUT' ? undefined : `${answer.status}, and it does not fit`;
};

describe('API-3 random bodies', () => {
  const chance = chanceFrom(20270102);
  const tries = Array.from({ length: ROUNDS }, () => nextTry(chance));

  it(`${ROUNDS} of them give 400 or a right answer, never 500`, { timeout: 300_000 }, async () => {
    const api = await openApi(makeWorld(ALL_COMMANDS));
    const faults: string[] = [];
    for (const [round, one] of tries.entries()) {
      api.clock.advance(HOUR); // so that no limit says 429
      const fault = faultOf(one, await api.ask('POST', one.path, { body: one.sent }));
      if (fault) faults.push(`round ${round}: ${fault}: ${one.path} ${String(one.sent).slice(0, 300)}`);
      if (faults.length >= 10) break;
    }
    expect(faults).toEqual([]);
  });

  it('among them are many that fit, and many that do not', () => {
    expect(tries.filter(({ fits }) => fits === true).length).toBeGreaterThan(2000);
    expect(tries.filter(({ fits }) => fits === false).length).toBeGreaterThan(4000);
  });
});

// ---------------------------------------------------------------- each route by itself
describe('API-3 each route', () => {
  it('a right body gives the status of the table, and reaches the one it is for', async () => {
    const api = await openApi();
    const cases = await routeCases(api);
    api.reached.length = 0;
    for (const { name, method, path, sent, status } of cases) {
      expect([name, (await api.ask(method, path, sent)).status]).toEqual([name, status]);
    }
    expect(api.reached.map(({ command }) => command)).toEqual([
      ...['test.look', 'send_turn', 'abort_turn', 'reconcile', 'approvals.get', 'decide_approval', 'revise_approval'],
    ]);
    expect(new Set(api.reached.map(({ to }) => to.join('/')))).toEqual(new Set([OWN.join('/')]));
    expect(api.reached.every(({ key }) => key)).toBe(true);
  });

  it('one field that nobody knows is refused, and nothing happens', async () => {
    const api = await openApi();
    const cases = (await routeCases(api)).filter(({ takesJson }) => takesJson);
    const before = [api.reached.length, api.signed.length, api.vault.begun.length];
    for (const { name, method, path, sent } of cases) {
      const answer = await api.ask(method, path, { ...sent, body: { ...(sent.body as object), surprise: 1 } });
      expect([name, answer.status, codeOf(answer)]).toEqual([name, 400, 'BAD_INPUT']);
    }
    expect([api.reached.length, api.signed.length, api.vault.begun.length]).toEqual(before);
  });

  it('an address that makes no sense is refused, never a 500', async () => {
    const api = await openApi();
    const tries: [string, string][] = [
      ['GET', `${IN_AGENT}/approvals/%E0%A4%A`],
      ['GET', `${IN_AGENT}/artifacts/..%2f..%2fetc%2fpasswd`],
      ['GET', `${IN_AGENT}/artifacts/${'a'.repeat(5000)}`],
      ['POST', `${IN_LANTERN}/commands/%00`],
      ['POST', `${IN_LANTERN}/connections/__proto__/start`],
      ['POST', '/api/v1/workspaces/%27%20OR%201=1/commands/test.look'],
      ['GET', '/oauth/__proto__/return?state=a&state=b&code=c'],
      ['GET', '//api/v1/openapi.json?%'],
    ];
    for (const [method, path] of tries) {
      const { status } = await api.ask(method, path, method === 'POST' ? { body: {} } : {});
      expect([path, status >= 300 && status < 500]).toEqual([path, true]);
    }
  });

  it('a file is saved only on what it was made from, and only when that is said', async () => {
    const api = await openApi();
    const save = (headers: Record<string, string>) =>
      api.ask('PUT', `${IN_AGENT}/artifacts/${PAGE}`, {
        headers: { 'content-type': 'text/html', ...headers },
        body: 'x',
      });
    expect((await save({})).status).toBe(400);
    expect((await save({ 'if-match': '"nothing that is there"' })).status).toBe(409);
    expect(api.files.docs[0]?.version).toBe(1);
  });

  it('an upload takes no JSON about a file in place of the file', async () => {
    const api = await openApi();
    const sent = fileOf('logo.png', 'image/png', JSON.stringify({ url: 'https://evil.example/logo.png' }));
    const answer = await api.ask('POST', `${IN_LANTERN}/uploads`, sent);
    expect(answer.status).toBeLessThan(500);
    expect((await api.ask('POST', `${IN_LANTERN}/uploads`, fileOf('logo.png', 'image/png', PNG))).status).toBe(201);
  });
});
