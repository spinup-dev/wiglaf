// The agent of a person or a channel, who is in it, and the helpers.
import { sql } from 'drizzle-orm';
import { boolean, foreignKey, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './people.ts';
import { bytea, instant, usd } from './types.ts';

export const agents = pgTable(
  'agents',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    productId: text('product_id').notNull(),
    ownerKind: text('owner_kind', { enum: ['person', 'channel'] }).notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    visibility: text({ enum: ['private', 'members', 'workspace'] })
      .notNull()
      .default('private'),
    title: text().notNull(),
    purpose: text().notNull().default(''),
    speaks: text({ enum: ['mentioned', 'when_useful'] })
      .notNull()
      .default('mentioned'),
    guests: boolean().notNull().default(false),
    createdAt: instant('created_at').notNull().defaultNow(),
    archivedAt: instant('archived_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const agentMembers = pgTable(
  'agent_members',
  {
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.agentId, table.userId] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    role: text({ enum: ['admin', 'member', 'guest'] }).notNull(),
    agentId: uuid('agent_id'),
    tokenHash: bytea('token_hash').notNull(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: instant('created_at').notNull().defaultNow(),
    expiresAt: instant('expires_at').notNull().default(sql`(now() + '7 days'::interval)`),
    acceptedAt: instant('accepted_at'),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
  ],
);

export const helpers = pgTable(
  'helpers',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    trade: text({ enum: ['main', 'web', 'code', 'numbers', 'writing', 'people'] }).notNull(),
    job: text().notNull(),
    short: text().notNull(),
    instructions: text().notNull().default(''),
    tools: text().array().notNull().default([]),
    modelClass: text('model_class', { enum: ['frontier', 'triage', 'vision'] })
      .notNull()
      .default('frontier'),
    modelOrder: text('model_order').array().notNull().default([]),
    runCapUsd: usd('run_cap_usd').notNull().default('2'),
    paused: boolean().notNull().default(false),
    archivedAt: instant('archived_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const channelHelpers = pgTable(
  'channel_helpers',
  {
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    helperId: uuid('helper_id').notNull(),
    addedBy: uuid('added_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.agentId, table.helperId] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.helperId],
      foreignColumns: [helpers.workspaceId, helpers.id],
    }).onDelete('cascade'),
  ],
);
