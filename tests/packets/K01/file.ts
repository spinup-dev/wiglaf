// The agent's own SQLite, in memory. It outlives the process, as the real file does: only what was committed is there after a crash.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { argsHash } from '../../../packages/protocol/src/index.ts';
import { type AgentDb, HERE } from './built.ts';
import { DAY, type Power } from './power.ts';

const AGENT_SQL = readFileSync(join(HERE, 'contracts/sqlite/agent.sql'), 'utf8');
type Row = Record<string, unknown>;

export class AgentFile {
  private readonly db = new DatabaseSync(':memory:');

  /** With the tables of version 1 and the lasting chat, unless it must be empty. */
  constructor(isEmpty = false) {
    if (isEmpty) return;
    this.db.exec(AGENT_SQL);
    this.add('channels', { id: 'main', kind: 'main', title: 'Wiglaf', created_at: Date.now() });
  }

  rows<T = Row>(sql: string, ...args: SQLInputValue[]): T[] {
    return this.db
      .prepare(sql)
      .all(...args)
      .map((row) => ({ ...row }) as T);
  }

  one<T = Row>(sql: string, ...args: SQLInputValue[]): T {
    const [found, ...more] = this.rows<T>(sql, ...args);
    if (!found || more.length) throw new Error(`${more.length ? 'more than one row' : 'no row'} for: ${sql}`);
    return found;
  }

  count(from: string, ...args: SQLInputValue[]): number {
    return this.one<{ n: number }>(`SELECT count(*) AS n FROM ${from}`, ...args).n;
  }

  add(table: string, row: Record<string, SQLInputValue>): void {
    const names = Object.keys(row);
    const marks = names.map(() => '?').join(', ');
    this.db.prepare(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${marks})`).run(...Object.values(row));
  }

  set(sql: string, ...args: SQLInputValue[]): void {
    this.db.prepare(sql).run(...args);
  }

  /** What the process had not committed when it died. */
  rollBack(): void {
    if (this.db.isTransaction) this.db.exec('ROLLBACK');
  }

  door(power: Power): AgentDb {
    const run = (sql: string, args: unknown[]): Row[] => {
      if (args.length) return this.rows(sql, ...(args as SQLInputValue[]));
      // Several statements at once, or one that gives no rows. Only a single reading one has an answer.
      if (/^\s*(SELECT|WITH|PRAGMA)\b|\bRETURNING\b/i.test(sql) && !/;\s*\S/.test(sql)) return this.rows(sql);
      this.db.exec(sql);
      return [];
    };
    return { execute: <T>(sql: string, ...args: unknown[]) => power.use('db', () => run(sql, args) as T[]) };
  }
}

// ---------------------------------------------------------------- things that are there before a test begins
export const BADGES = {
  connectionId: 'conn-meera',
  to: ['kiran@northgate.example'],
  cc: ['lina@lantern.example'],
  bcc: [],
  subject: 'Badges for Friday',
  body: 'Hi Kiran, can you print 120 badges by Friday?\n\nMeera',
  files: [],
} as const;

/** A card that waits. Without a turn behind it: whoever asked is a press, a workflow, an API key or a block. */
export const addCard = (file: AgentFile, id: string, askedBy: { kind: string; id: string }): { argsHash: string } => {
  const hash = argsHash('mail.send', '1', BADGES);
  file.add('approvals', {
    id,
    asked_by_kind: askedBy.kind,
    asked_by_id: askedBy.id,
    title: 'Send this email to 2 people?',
    yes_label: 'Send to 2 people',
    tool: 'mail.send',
    tool_version: '1',
    args_json: JSON.stringify(BADGES),
    args_hash: hash,
    destination: '2 people',
    created_at: Date.now(),
    expires_at: Date.now() + 7 * DAY,
  });
  return { argsHash: hash };
};

export const addTask = (file: AgentFile, id: string, status = 'working'): void =>
  file.add('tasks', {
    id,
    source_channel_id: 'main',
    title: 'Find a hall for 120 people',
    status,
    started_by_kind: 'agent',
    created_at: Date.now(),
    updated_at: Date.now(),
  });

/** A task that asked something and waits for the answer. The answer starts a turn in that task. */
export const addQuestion = (file: AgentFile, id: string, taskId: string): void => {
  addTask(file, taskId, 'needs_input');
  file.add('task_questions', {
    id,
    task_id: taskId,
    question: 'Which city?',
    options_json: JSON.stringify([{ label: 'Jaipur' }, { label: 'Udaipur' }]),
    created_at: Date.now(),
  });
};
