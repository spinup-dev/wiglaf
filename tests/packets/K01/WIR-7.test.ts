// WIR-7: whatever the client sends again after a lost answer is done once. Each keyed message twice, with the process killed before the answer.
// A second card, screen or run never appears. The process dies at each place where it can, and the last one is just before the answer.
import { beforeEach, describe, expect, it } from 'vitest';
import type { ApprovalId, ClientCommand, QuestionId, TaskId } from '../../../packages/protocol/src/index.ts';
import type { AgentDb, AnsweredElsewhere, Answerer } from './built.ts';
import { atEachCall } from './crash.ts';
import { addCard, addQuestion, addTask, BADGES } from './file.ts';
import { lastWords, MEERA, ok, resultsSince } from './outside.ts';
import { HOUR, holdTime, settle, until } from './power.ts';
import { ELSEWHERE, type Life, World } from './world.ts';

const KEY = { idempotencyKey: 'the-same-press' };
const CARD = '01KE0000000000000000000CRD' as ApprovalId;
const ASK = 'Look for a hall';

interface Case {
  /** What is there before, and the message that is sent twice. */
  before(world: World, life: Life): ClientCommand | Promise<ClientCommand>;
  /** What must be there exactly once, each as what follows FROM. */
  once?: readonly string[];
  /** What may be there once or not at all: an act that the crash cut in two is not done again, and the person is asked. */
  notTwice?: (world: World) => number;
  never?: (world: World) => number;
}

const PERSONS_MESSAGE = "messages WHERE author_kind = 'person'";
const askingFor = (text: string): ClientCommand => ({ type: 'send_turn', text, ...KEY });
/** A turn whose model would go on for an hour. */
const longTurn = async (world: World, life: Life) => {
  world.out.script = (request) => ({
    text: 'Once upon a time there was a hall.',
    forAnHour: lastWords(request) === ASK,
  });
  const turnId = await world.say(life, ASK);
  await until('the model is writing', () => world.out.asks.length === 1);
  return turnId;
};

const OURS: Readonly<Record<string, Case>> = {
  'send_turn, and a card comes of it': {
    before: (world) => {
      world.out.script = () => ({ calls: [{ name: 'mail.send', args: BADGES }] });
      return askingFor('Send the badge email');
    },
    once: ['turns', PERSONS_MESSAGE, 'approvals'],
    never: (world) => world.out.outbox.length,
  },
  'send_turn, and a helper begins': {
    before: (world) => {
      const call = world.startsHelper('task-halls' as TaskId);
      world.out.script = (request) => (resultsSince(request, ASK) ? { text: 'Scout is on it.' } : { calls: [call] });
      return askingFor(ASK);
    },
    once: ['turns', PERSONS_MESSAGE],
    notTwice: (world) => world.file.count('helper_runs'),
  },
  steer: {
    before: async (world, life) => {
      const to = { turnId: await longTurn(world, life) };
      return { type: 'steer', to, text: 'Only in Jaipur', ...KEY };
    },
    once: ['turns', 'pending_steers'],
  },
  abort_turn: {
    before: async (world, life) => ({ type: 'abort_turn', turnId: await longTurn(world, life), ...KEY }),
    once: ["turns WHERE outcome = 'aborted'", "ui_events WHERE type = 'turn_completed'"],
  },
  decide_approval: {
    before: (world) => {
      const { argsHash } = addCard(world.file, CARD, { kind: 'person', id: MEERA });
      return { type: 'decide_approval', approvalId: CARD, decision: 'approve', argsHash, ...KEY };
    },
    once: ['turns', `turns WHERE resumes_approval = '${CARD}'`, "approvals WHERE status = 'approved'"],
    notTwice: (world) => world.out.outbox.length,
  },
  revise_approval: {
    before: (world) => {
      addCard(world.file, CARD, { kind: 'person', id: MEERA });
      const args = { ...BADGES, body: 'Hi Kiran, 121 badges please.' };
      return { type: 'revise_approval', approvalId: CARD, args, ...KEY };
    },
    once: [
      "approvals WHERE status = 'pending'",
      `approvals WHERE id = '${CARD}' AND status = 'invalidated' AND replaced_by IN (SELECT id FROM approvals WHERE status = 'pending')`,
      "approvals WHERE status <> 'pending'",
    ],
  },
  answer_question: {
    before: (world) => {
      addQuestion(world.file, 'question-1', 'task-1');
      return { type: 'answer_question', questionId: 'question-1' as QuestionId, answer: { text: 'Jaipur' }, ...KEY };
    },
    once: ["turns WHERE task_id = 'task-1'", 'task_questions WHERE answered_at IS NOT NULL'],
  },
};

/** What another packet would leave behind: a card, a run or a screen. */
const leaves = async (world: World, db: AgentDb, what: string): Promise<unknown> => {
  const id = world.out.nextId();
  const now = Date.now();
  if (what === 'screen')
    await db.execute(
      "INSERT INTO live_screens (id, person_id, why, catalog, body_json, made_by, made_at) VALUES (?, ?, 'asked', 'parts@1', '{}', 'rules', ?)",
      ...[id, MEERA, now],
    );
  else if (what === 'run')
    await db.execute(
      "INSERT INTO helper_runs (id, helper_id, task_id, job, state, cap_usd) VALUES (?, 'scout', 'task-halls', 'Halls', 'done', 1)",
      id,
    );
  else
    await db.execute(
      "INSERT INTO approvals (id, asked_by_kind, asked_by_id, title, yes_label, tool, tool_version, args_json, args_hash, destination, created_at, expires_at) VALUES (?, 'person', ?, 'Share?', 'Share', 'files.share', '1', '{}', ?, 'Lina', ?, ?)",
      ...[id, MEERA, '0'.repeat(64), now, now + HOUR],
    );
  return { id };
};
const LEFT = { screen: 'live_screens', run: 'helper_runs', card: 'approvals' } as const;
const whatComesOf = (type: AnsweredElsewhere): keyof typeof LEFT => {
  if (/screen|pick|tick/.test(type)) return 'screen';
  return /run|pause|control|hand/.test(type) && type !== 'run_command' ? 'run' : 'card';
};
/** The engine only passes these on, so nothing of them matters here but the type and the key. */
const messageOf = (type: AnsweredElsewhere, more: object = {}): ClientCommand =>
  ({ type, ...KEY, ...more }) as unknown as ClientCommand;

const worldFor = (type?: AnsweredElsewhere): World => {
  const answerers: Partial<Record<AnsweredElsewhere, Answerer>> = {};
  const world = new World({ answerers });
  addTask(world.file, 'task-halls');
  if (type) answerers[type] = async ({ db }) => ok(await leaves(world, db, whatComesOf(type)));
  return world;
};

const sentTwice = async (make: () => World, { before, once = [], notTwice, never }: Case): Promise<void> => {
  await atEachCall({
    before: async () => {
      const world = make();
      const life = await world.wake();
      return { world, life, what: await before(world, life) };
    },
    act: ({ life, what }) => life.send(what),
    isDone: ({ world, what }) => what.type === 'steer' || world.nothingRuns(),
    after: async ({ world, life, what, died }) => {
      const first = await life.send(what);
      expect(first, died).toMatchObject({ ok: true });
      expect(await life.send(what), `${died}: the same answer again`).toEqual(first);
      await until(`${died}: nothing runs any more`, () => what.type === 'steer' || world.nothingRuns());
      await settle();
      for (const from of once) expect(world.file.count(from), `${died}: ${from}`).toBe(1);
      if (notTwice) expect(notTwice(world), died).toBeLessThanOrEqual(1);
      if (never) expect(never(world), died).toBe(0);
    },
  });
};

beforeEach(() => holdTime());

describe('the messages that the engine answers', () => {
  it.each(Object.entries(OURS))('%s', (_, story) => sentTwice(worldFor, story), 120_000);
});

describe('the messages that others answer, and the engine passes on', () => {
  it.each(ELSEWHERE)('%s', async (type) => {
    await sentTwice(() => worldFor(type), { before: () => messageOf(type), once: [LEFT[whatComesOf(type)]] });
  });
});

it('the same key with other content is refused with KEY_REUSED, and changes nothing', async () => {
  const world = worldFor('open_screen');
  const life = await world.wake();
  const both: readonly (readonly [ClientCommand, ClientCommand])[] = [
    [askingFor('Good morning'), askingFor('Good night')],
    [
      { ...messageOf('open_screen', { width: 1280 }), idempotencyKey: 'another-press' } as ClientCommand,
      { ...messageOf('open_screen', { width: 390 }), idempotencyKey: 'another-press' } as ClientCommand,
    ],
  ];
  for (const [first, other] of both) {
    expect(await life.send(first)).toMatchObject({ ok: true });
    expect(await life.send(other)).toMatchObject({ ok: false, error: { code: 'KEY_REUSED' } });
  }
  await until('nothing runs any more', () => world.nothingRuns());
  expect(world.file.count('turns')).toBe(1);
  expect(world.file.count(PERSONS_MESSAGE)).toBe(1);
  expect(world.file.count('live_screens')).toBe(1);
});

it('two copies at the same moment are one', async () => {
  const world = worldFor('open_screen');
  const life = await world.wake();
  for (const command of [
    askingFor(ASK),
    { ...messageOf('open_screen'), idempotencyKey: 'another-press' } as ClientCommand,
  ]) {
    const [first, second] = await Promise.all([life.send(command), life.send(command)]);
    expect(first).toMatchObject({ ok: true });
    expect(second).toEqual(first);
  }
  await until('nothing runs any more', () => world.nothingRuns());
  expect(world.file.count('turns')).toBe(1);
  expect(world.file.count('live_screens')).toBe(1);
});
