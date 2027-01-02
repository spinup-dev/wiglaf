// Rented computers and browsers, their saved copies, and how a repo is set up.
import { sql } from 'drizzle-orm';
import { bigint, boolean, pgTable, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './people.ts';
import { bytea, instant } from './types.ts';

export const computeHands = pgTable('compute_hands', {
  handId: uuid('hand_id').primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  kind: text({
    enum: ['sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t2', 'browser_t3', 'companion_local'],
  }).notNull(),
  provider: text().notNull(),
  name: text().notNull().default(''),
  personId: uuid('person_id').references(() => users.id, { onDelete: 'set null' }),
  agentId: uuid('agent_id'),
  helperId: uuid('helper_id'),
  taskId: text('task_id'),
  runId: text('run_id'),
  kept: boolean().notNull().default(false),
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
  leaseEpoch: bigint('lease_epoch', { mode: 'number' }).notNull().default(1),
  leaseExpiresAt: instant('lease_expires_at'),
  takeoverId: text('takeover_id'),
  controlledBy: uuid('controlled_by').references(() => users.id, { onDelete: 'set null' }),
  controlEndsAt: instant('control_ends_at'),
  state: text({ enum: ['starting', 'running', 'stopped', 'destroyed'] }).notNull(),
  paused: boolean().notNull().default(false),
  startedAt: instant('started_at'),
  diskUntil: instant('disk_until'),
  createdAt: instant('created_at').notNull().defaultNow(),
  lastUsedAt: instant('last_used_at').notNull().defaultNow(),
  lastUsedBy: uuid('last_used_by'),
});

export const computerCopies = pgTable(
  'computer_copies',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    personId: uuid('person_id').references(() => users.id, { onDelete: 'set null' }),
    name: text().notNull(),
    repo: text(),
    madeFrom: text('made_from'),
    snapshotId: text('snapshot_id').notNull(),
    bytes: bigint({ mode: 'number' }).notNull().default(0),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const repoSetups = pgTable(
  'repo_setups',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    repo: text().notNull(),
    commands: text().array().notNull().default([]),
    size: text({ enum: ['small', 'large'] })
      .notNull()
      .default('small'),
    encValues: bytea('enc_values'),
    changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
    changedAt: instant('changed_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.repo] })],
);
