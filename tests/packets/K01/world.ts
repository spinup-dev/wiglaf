// One agent in its world. world.wake() is a new life of the process on the same file.
import { expect } from 'vitest';
import {
  type ActorKey,
  ANSWERED_BY,
  type Caller,
  type ClientCommand,
  type MessagePart,
  type Result,
  type ServerEvent,
  type TaskId,
  type TurnId,
} from '../../../packages/protocol/src/index.ts';
import {
  type AgentEngine,
  type AgentNeeds,
  type AnsweredElsewhere,
  type Answerer,
  builtAgent,
  type Change,
} from './built.ts';
import { doorsOf } from './doors.ts';
import { AgentFile, addTask } from './file.ts';
import { byPerson, MEERA, MEERAS_AGENT, no, Outside, ok, WS } from './outside.ts';
import { Power, until } from './power.ts';

interface Setting {
  owner: AgentNeeds['owner'];
  agentId: Extract<ActorKey, readonly ['agent', ...unknown[]]>[2];
  isEmpty?: boolean;
  changes?: readonly Change[];
  answerers?: Partial<Record<AnsweredElsewhere, Answerer>>;
}
const SCOUT = '0194a000-0000-7000-8000-00000000c001';
const MEERAS: Setting = { owner: { kind: 'person', id: MEERA }, agentId: MEERAS_AGENT };

export interface Life {
  engine: AgentEngine;
  power: Power;
  send(command: ClientCommand, caller?: Caller): Promise<Result<unknown>>;
}
export interface TurnRow {
  id: TurnId;
  state: string;
  outcome: string | null;
  task_id: string | null;
  resumes_approval: string | null;
  person_id: string;
  completed_at: number | null;
}
/** The messages that other packets answer. */
export const ELSEWHERE = Object.entries(ANSWERED_BY).flatMap(([type, packet]) =>
  packet === 'K01' || /^(resume|watch_|unwatch_|hand_signal|hand_input|doc_)/.test(type)
    ? []
    : [type as AnsweredElsewhere],
);
const nobodyAnswers = Object.fromEntries(ELSEWHERE.map((type) => [type, async () => no('NOT_ALLOWED_HERE')]));

export class World {
  readonly out = new Outside();
  readonly file: AgentFile;
  private readonly setting: Setting;
  private life: Life | undefined;
  private lastKey = 0;

  constructor(setting: Partial<Setting> = {}) {
    this.setting = { ...MEERAS, ...setting };
    this.file = new AgentFile(this.setting.isEmpty);
  }

  /** A new life. The one before is dead from then on. `before` runs when the power is on and nobody has woken yet. */
  async wake(before: (power: Power) => void = () => {}): Promise<Life> {
    const { createAgentEngine } = await builtAgent();
    this.life?.power.cut();
    const power = new Power(() => this.file.rollBack());
    before(power);
    const engine = createAgentEngine(this.needs(power));
    const send: Life['send'] = (command, caller = byPerson(MEERA)) => engine.send(caller, command);
    this.life = { engine, power, send };
    let woke: Result<void> | undefined;
    void engine.wake().then((answer) => {
      woke = answer;
    });
    await until('the agent is awake', () => woke !== undefined || power.isCut);
    if (!power.isCut) expect(woke).toMatchObject({ ok: true });
    return this.life;
  }

  private needs(power: Power): AgentNeeds {
    const { owner, agentId, changes, answerers } = this.setting;
    return {
      key: ['agent', WS, agentId],
      owner,
      db: this.file.door(power),
      clock: { now: () => Date.now() },
      ids: { next: () => this.out.nextId() },
      doors: doorsOf(this.out, this.file, power),
      answerers: { ...nobodyAnswers, ...answerers } as AgentNeeds['answerers'],
      tell: (event: ServerEvent) => {
        if (!power.isCut) this.out.told.push(event);
      },
      ...(changes ? { changes } : {}),
    };
  }

  /** Gives the tool `helpers.start`, as K15 makes it: it begins a helper in a task and answers with its run at once. What the model calls for it. */
  startsHelper(taskId: TaskId): { name: string; args: unknown } {
    this.out.give({
      name: 'helpers.start',
      risk: 'change',
      run: async ({ key }) => {
        const before = this.out.done.get(key);
        if (before) return before;
        if (!this.file.count('tasks WHERE id = ?', taskId)) addTask(this.file, taskId);
        const row = { task_id: taskId, job: 'Look at halls', state: 'working', cap_usd: 1, started_at: Date.now() };
        const runId = this.out.nextId();
        this.file.add('helper_runs', { ...row, id: runId, helper_id: SCOUT });
        const started = ok({ runId });
        this.out.done.set(key, started);
        return started;
      },
    });
    return { name: 'helpers.start', args: { job: 'Look at halls', results: 'Three halls' } };
  }

  /** A key that a device would make for one press. */
  key(): { idempotencyKey: string } {
    this.lastKey += 1;
    return { idempotencyKey: `press-${this.lastKey}` };
  }

  /** Says something in the chat, and gives the turn that it began. */
  async say(life: Life, text: string, caller?: Caller): Promise<TurnId> {
    const answer = await life.send({ type: 'send_turn', text, ...this.key() }, caller);
    expect(answer, `"${text}" is taken in`).toMatchObject({ ok: true, value: { turnId: expect.any(String) } });
    return (answer as { value: { turnId: TurnId } }).value.turnId;
  }

  /** Says something, and waits for what comes back. */
  async hear(life: Life, text: string, caller?: Caller): Promise<string> {
    const turn = await this.say(life, text, caller);
    await this.ended(turn);
    return this.answerOf(turn);
  }

  turn(id: string): TurnRow {
    return this.file.one<TurnRow>('SELECT * FROM turns WHERE id = ?', id);
  }
  hasEnded(id: string): boolean {
    return this.file.count("turns WHERE id = ? AND state IN ('completed', 'failed', 'unclear')", id) === 1;
  }
  nothingRuns(): boolean {
    return this.file.count("turns WHERE state NOT IN ('completed', 'failed', 'unclear')") === 0;
  }
  async ended(id: string, realMs?: number): Promise<TurnRow> {
    await until(`turn ${id} ended`, () => this.hasEnded(id), realMs);
    return this.turn(id);
  }

  /** What the agent wrote in a turn, in everything the chat shows of it. */
  answerOf(turn: string): string {
    const sql = "SELECT parts_json AS parts FROM messages WHERE turn_id = ? AND author_kind = 'agent' ORDER BY n";
    const parts = this.file.rows<{ parts: string }>(sql, turn).flatMap((r) => JSON.parse(r.parts) as MessagePart[]);
    return parts.flatMap((part) => (part.kind === 'text' ? [part.text] : [])).join('\n');
  }

  /** The events that stand in `ui_events`. */
  events<T extends ServerEvent['type']>(type: T): Extract<ServerEvent, { type: T }>[] {
    const sql = 'SELECT payload_json AS body FROM ui_events WHERE type = ? ORDER BY seq';
    return this.file.rows<{ body: string }>(sql, type).map((row) => JSON.parse(row.body));
  }
}
