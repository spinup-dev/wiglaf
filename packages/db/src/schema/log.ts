// The log, calls that may come twice, and deletions.
import { sql } from 'drizzle-orm';
import { bigint, jsonb, pgTable, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './people.ts';
import { bytea, instant } from './types.ts';

export const auditLog = pgTable(
  'audit_log',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    seq: bigint({ mode: 'number' }).notNull(),
    at: instant('at').notNull().defaultNow(),
    actorType: text('actor_type', { enum: ['person', 'agent', 'system'] }).notNull(),
    actorId: text('actor_id').notNull(),
    onBehalfOf: uuid('on_behalf_of'),
    action: text().notNull(),
    target: text(),
    approvalId: text('approval_id'),
    detailJson: jsonb('detail_json').notNull().default({}),
    prevHash: bytea('prev_hash').notNull(),
    thisHash: bytea('this_hash').notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.seq] })],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    key: text().notNull(),
    requestHash: bytea('request_hash').notNull(),
    status: smallint(),
    responseJson: jsonb('response_json'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId, table.key] })],
);

export const deletionJobs = pgTable('deletion_jobs', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id'),
  personId: uuid('person_id'),
  askedBy: uuid('asked_by').notNull(),
  askedAt: instant('asked_at').notNull().defaultNow(),
  partsDone: text('parts_done').array().notNull().default([]),
  proofJson: jsonb('proof_json').notNull().default({}),
  finishedAt: instant('finished_at'),
});
