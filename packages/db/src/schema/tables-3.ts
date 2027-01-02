import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  foreignKey,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users, workspaces } from './tables-1.ts';
import { bytea } from './types.ts';

export const notifications = pgTable(
  'notifications',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    reason: text().notNull(),
    ref: text().notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    sendAfter: timestamp('send_after', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'string' }),
    handledAt: timestamp('handled_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);

export const agents = pgTable(
  'agents',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    productId: text('product_id').notNull(),
    ownerKind: text('owner_kind').notNull(),
    ownerId: uuid('owner_id').notNull(),
    visibility: text().default('private').notNull(),
    title: text().notNull(),
    purpose: text().default('').notNull(),
    speaks: text().default('mentioned').notNull(),
    guests: boolean().default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.ownerId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const oneTimeCodes = pgTable(
  'one_time_codes',
  {
    codeHash: bytea('code_hash').primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    forWhat: text('for_what').notNull(),
    agentId: uuid('agent_id'),
    detailJson: jsonb('detail_json').default({}).notNull(),
    encSecret: bytea('enc_secret'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' })
      .default(sql`(now() + '00:10:00'::interval)`)
      .notNull(),
    usedAt: timestamp('used_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
  ],
);

export const deletionJobs = pgTable('deletion_jobs', {
  id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
  workspaceId: uuid('workspace_id'),
  personId: uuid('person_id'),
  askedBy: uuid('asked_by').notNull(),
  askedAt: timestamp('asked_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  partsDone: text('parts_done').array().default(['']).notNull(),
  proofJson: jsonb('proof_json').default({}).notNull(),
  finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'string' }),
});

export const computeHands = pgTable(
  'compute_hands',
  {
    handId: uuid('hand_id').default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    kind: text().notNull(),
    provider: text().notNull(),
    name: text().default('').notNull(),
    personId: uuid('person_id'),
    agentId: uuid('agent_id'),
    helperId: uuid('helper_id'),
    taskId: text('task_id'),
    runId: text('run_id'),
    kept: boolean().default(false).notNull(),
    deviceId: uuid('device_id'),
    externalId: text('external_id'),
    volumeId: text('volume_id'),
    image: text(),
    startedFrom: text('started_from'),
    cores: smallint(),
    memoryBytes: bigint('memory_bytes', { mode: 'number' }),
    diskBytes: bigint('disk_bytes', { mode: 'number' }),
    profileR2Key: text('profile_r2_key'),
    leaseOwnerActor: text('lease_owner_actor'),
    leaseEpoch: bigint('lease_epoch', { mode: 'number' }).default(1).notNull(),
    leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true, mode: 'string' }),
    takeoverId: text('takeover_id'),
    controlledBy: uuid('controlled_by'),
    controlEndsAt: timestamp('control_ends_at', { withTimezone: true, mode: 'string' }),
    state: text().notNull(),
    paused: boolean().default(false).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }),
    diskUntil: timestamp('disk_until', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    lastUsedBy: uuid('last_used_by'),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }),
    foreignKey({ columns: [table.controlledBy], foreignColumns: [users.id] }),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    email: text().notNull(),
    role: text().notNull(),
    agentId: uuid('agent_id'),
    tokenHash: bytea('token_hash').notNull(),
    invitedBy: uuid('invited_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' })
      .default(sql`(now() + '7 days'::interval)`)
      .notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.invitedBy], foreignColumns: [users.id] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
  ],
);

export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    principalType: text('principal_type').notNull(),
    principalId: uuid('principal_id').notNull(),
    name: text().notNull(),
    keyHash: bytea('key_hash').notNull(),
    lastFour: text('last_four').notNull(),
    scopes: text().array().notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'string' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.createdBy], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
