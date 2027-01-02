import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  foreignKey,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users, workspaces } from './tables-1.ts';
import { agents } from './tables-3.ts';
import { bases } from './tables-5.ts';
import { bytea, tsvector } from './types.ts';

export const memberships = pgTable(
  'memberships',
  {
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    role: text().notNull(),
    monthCapUsd: numeric('month_cap_usd', { precision: 12, scale: 6 }),
    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.userId, table.workspaceId] }),
  ],
);

export const workspaceBlocks = pgTable(
  'workspace_blocks',
  {
    workspaceId: uuid('workspace_id').notNull(),
    blockId: text('block_id').notNull(),
    version: text().notNull(),
    enabled: boolean().default(true).notNull(),
    settingsJson: jsonb('settings_json').default({}).notNull(),
    changedBy: uuid('changed_by'),
    changedAt: timestamp('changed_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.changedBy], foreignColumns: [users.id] }),
    primaryKey({ columns: [table.blockId, table.workspaceId] }),
  ],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    key: text().notNull(),
    requestHash: bytea('request_hash').notNull(),
    status: smallint(),
    responseJson: jsonb('response_json'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.key, table.userId, table.workspaceId] }),
  ],
);

export const repoSetups = pgTable(
  'repo_setups',
  {
    workspaceId: uuid('workspace_id').notNull(),
    repo: text().notNull(),
    commands: text().array().default(['']).notNull(),
    size: text().default('small').notNull(),
    encValues: bytea('enc_values'),
    changedBy: uuid('changed_by'),
    changedAt: timestamp('changed_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.changedBy], foreignColumns: [users.id] }),
    primaryKey({ columns: [table.repo, table.workspaceId] }),
  ],
);

export const computerCopies = pgTable(
  'computer_copies',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    personId: uuid('person_id'),
    name: text().notNull(),
    repo: text(),
    madeFrom: text('made_from'),
    snapshotId: text('snapshot_id').notNull(),
    bytes: bigint({ mode: 'number' }).default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const libraryItems = pgTable(
  'library_items',
  {
    workspaceId: uuid('workspace_id').notNull(),
    ref: text().notNull(),
    blockId: text('block_id').notNull(),
    itemType: text('item_type').notNull(),
    title: text().notNull(),
    line: text(),
    madeBy: text('made_by'),
    helperId: uuid('helper_id'),
    thumbKey: text('thumb_key'),
    liveUrl: text('live_url'),
    bytes: bigint({ mode: 'number' }).default(0).notNull(),
    bodyText: text('body_text'),
    agentId: uuid('agent_id'),
    baseId: uuid('base_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
    words: tsvector('words').generatedAlwaysAs(
      sql`(setweight(to_tsvector('simple'::regconfig, title), 'A'::"char") || setweight(to_tsvector('simple'::regconfig, COALESCE(body_text, ''::text)), 'B'::"char"))`,
    ),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
    foreignKey({ columns: [table.workspaceId, table.baseId], foreignColumns: [bases.id, bases.workspaceId] }).onDelete(
      'cascade',
    ),
    primaryKey({ columns: [table.ref, table.workspaceId] }),
  ],
);

export const itemShares = pgTable(
  'item_shares',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    ref: text().notNull(),
    withKind: text('with_kind').notNull(),
    withId: uuid('with_id'),
    tokenHash: bytea('token_hash'),
    may: text().default('see').notNull(),
    sharedBy: uuid('shared_by'),
    approvalId: text('approval_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.sharedBy], foreignColumns: [users.id] }),
    foreignKey({
      columns: [table.workspaceId, table.ref],
      foreignColumns: [libraryItems.ref, libraryItems.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const siemTargets = pgTable(
  'siem_targets',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    name: text().notNull(),
    url: text().notNull(),
    encSecret: bytea('enc_secret'),
    lastSeq: bigint('last_seq', { mode: 'number' }).default(0).notNull(),
    lastSentAt: timestamp('last_sent_at', { withTimezone: true, mode: 'string' }),
    failingSince: timestamp('failing_since', { withTimezone: true, mode: 'string' }),
    lastError: text('last_error'),
    pausedAt: timestamp('paused_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);
