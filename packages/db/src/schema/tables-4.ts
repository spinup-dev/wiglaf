import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  date,
  foreignKey,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users, workspaces } from './tables-1.ts';
import { agents } from './tables-3.ts';
import { bytea } from './types.ts';

export const budgetReservations = pgTable(
  'budget_reservations',
  {
    reservationId: uuid('reservation_id').default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    personId: uuid('person_id').notNull(),
    day: date().notNull(),
    jobId: text('job_id').notNull(),
    taskId: text('task_id'),
    reservedUsd: numeric('reserved_usd', { precision: 12, scale: 6 }).notNull(),
    settledUsd: numeric('settled_usd', { precision: 12, scale: 6 }),
    status: text().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' })
      .default(sql`(now() + '00:15:00'::interval)`)
      .notNull(),
  },
  (table) => [foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade')],
);

export const usageLedger = pgTable(
  'usage_ledger',
  {
    id: bigserial({ mode: 'bigint' }).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    personId: uuid('person_id'),
    day: date().notNull(),
    agentId: uuid('agent_id').notNull(),
    helperId: uuid('helper_id'),
    taskId: text('task_id'),
    runId: text('run_id'),
    turnId: text('turn_id'),
    handId: uuid('hand_id'),
    kind: text().notNull(),
    provider: text().notNull(),
    model: text(),
    units: numeric().notNull(),
    costUsd: numeric('cost_usd', { precision: 12, scale: 6 }).default('0').notNull(),
    paidBy: text('paid_by').default('house').notNull(),
    reservationId: uuid('reservation_id'),
    dedupeKey: text('dedupe_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }),
  ],
);

export const userByoKeys = pgTable(
  'user_byo_keys',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    shared: boolean().default(false).notNull(),
    provider: text().notNull(),
    baseUrl: text('base_url'),
    encApiKey: bytea('enc_api_key').notNull(),
    isNoTrain: boolean('is_no_train').default(false).notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);

export const ssoConnections = pgTable(
  'sso_connections',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    kind: text().notNull(),
    issuer: text().notNull(),
    configJson: jsonb('config_json').notNull(),
    encSecret: bytea('enc_secret'),
    certificates: text().array().default(['']).notNull(),
    required: boolean().default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade')],
);

export const dataJobs = pgTable(
  'data_jobs',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    personId: uuid('person_id').notNull(),
    kind: text().notNull(),
    ofWhat: text('of_what').notNull(),
    state: text().default('waiting').notNull(),
    partsDone: text('parts_done').array().default(['']).notNull(),
    fileKey: text('file_key'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);

export const retentionRules = pgTable(
  'retention_rules',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    ofWhat: text('of_what').notNull(),
    agentId: uuid('agent_id'),
    keepDays: integer('keep_days'),
    setBy: uuid('set_by'),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.setBy], foreignColumns: [users.id] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
  ],
);

export const legalHolds = pgTable(
  'legal_holds',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    name: text().notNull(),
    people: uuid().array().notNull(),
    setBy: uuid('set_by'),
    since: timestamp({ withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.setBy], foreignColumns: [users.id] }),
  ],
);

export const directoryLinks = pgTable(
  'directory_links',
  {
    workspaceId: uuid('workspace_id').primaryKey().notNull(),
    tokenHash: bytea('token_hash').notNull(),
    groupRoles: jsonb('group_roles').default({}).notNull(),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade')],
);

export const agentMembers = pgTable(
  'agent_members',
  {
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    userId: uuid('user_id').notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.agentId, table.userId, table.workspaceId] }),
  ],
);
