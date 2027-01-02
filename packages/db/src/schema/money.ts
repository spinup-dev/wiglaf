// What is held, what is spent, what a plan has left, and who pays.
import { sql } from 'drizzle-orm';
import { bigint, bigserial, date, integer, numeric, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './people.ts';
import { instant, usd } from './types.ts';

export const workspaceBudgets = pgTable(
  'workspace_budgets',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    day: date().notNull(),
    personId: uuid('person_id').notNull(),
    spentUsd: usd('spent_usd').notNull().default('0'),
    heldUsd: usd('held_usd').notNull().default('0'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.day, table.personId] })],
);

export const budgetReservations = pgTable('budget_reservations', {
  reservationId: uuid('reservation_id').primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  personId: uuid('person_id').notNull(),
  day: date().notNull(),
  jobId: text('job_id').notNull(),
  taskId: text('task_id'),
  reservedUsd: usd('reserved_usd').notNull(),
  settledUsd: usd('settled_usd'),
  status: text({ enum: ['held', 'settled', 'released'] }).notNull(),
  expiresAt: instant('expires_at').notNull().default(sql`(now() + '00:15:00'::interval)`),
});

export const usageLedger = pgTable('usage_ledger', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  personId: uuid('person_id').references(() => users.id, { onDelete: 'set null' }),
  day: date().notNull(),
  agentId: uuid('agent_id').notNull(),
  helperId: uuid('helper_id'),
  taskId: text('task_id'),
  runId: text('run_id'),
  turnId: text('turn_id'),
  handId: uuid('hand_id'),
  kind: text({
    enum: ['llm', 'sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t1', 'browser_t2', 'browser_t3', 'voice'],
  }).notNull(),
  provider: text().notNull(),
  model: text(),
  units: numeric().notNull(),
  costUsd: usd('cost_usd').notNull().default('0'),
  paidBy: text('paid_by', { enum: ['person', 'team', 'house'] })
    .notNull()
    .default('house'),
  reservationId: uuid('reservation_id'),
  dedupeKey: text('dedupe_key').notNull(),
  createdAt: instant('created_at').notNull().defaultNow(),
});

export const workspaceCounters = pgTable(
  'workspace_counters',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    month: date().notNull(),
    personId: uuid('person_id').notNull(),
    kind: text({ enum: ['private_messages', 'computer_ms', 'browser_ms', 'storage_bytes', 'made_apps'] }).notNull(),
    used: bigint({ mode: 'number' }).notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.month, table.personId, table.kind] })],
);

export const subscriptions = pgTable('subscriptions', {
  workspaceId: uuid('workspace_id')
    .primaryKey()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  provider: text().notNull(),
  externalId: text('external_id').notNull(),
  status: text({ enum: ['trialing', 'active', 'past_due', 'canceled'] }).notNull(),
  seats: integer().notNull().default(1),
  trialEndsAt: instant('trial_ends_at'),
  renewsAt: instant('renews_at'),
});
