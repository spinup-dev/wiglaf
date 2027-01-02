import { sql } from 'drizzle-orm';
import { bigint, date, foreignKey, numeric, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { helpers, users, workspaces } from './tables-1.ts';
import { agents } from './tables-3.ts';
import { bytea } from './types.ts';

export const agreements = pgTable(
  'agreements',
  {
    userId: uuid('user_id').notNull(),
    document: text().notNull(),
    version: text().notNull(),
    at: timestamp({ withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.document, table.userId, table.version] }),
  ],
);

export const channelBindings = pgTable(
  'channel_bindings',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id'),
    provider: text().notNull(),
    externalId: text('external_id'),
    urlTokenHash: bytea('url_token_hash'),
    encCredentials: bytea('enc_credentials'),
    status: text().default('active').notNull(),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.createdBy], foreignColumns: [users.id] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const inboundMessages = pgTable(
  'inbound_messages',
  {
    workspaceId: uuid('workspace_id').notNull(),
    bindingId: uuid('binding_id').notNull(),
    externalMessageId: text('external_message_id').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.bindingId],
      foreignColumns: [channelBindings.id, channelBindings.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.bindingId, table.externalMessageId, table.workspaceId] }),
  ],
);

export const channelHelpers = pgTable(
  'channel_helpers',
  {
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    helperId: uuid('helper_id').notNull(),
    addedBy: uuid('added_by'),
  },
  (table) => [
    foreignKey({ columns: [table.addedBy], foreignColumns: [users.id] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.id, agents.workspaceId],
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.helperId],
      foreignColumns: [helpers.id, helpers.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.agentId, table.helperId, table.workspaceId] }),
  ],
);

export const verifiedDomains = pgTable(
  'verified_domains',
  {
    workspaceId: uuid('workspace_id').notNull(),
    domain: text().notNull(),
    dnsToken: text('dns_token').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.domain, table.workspaceId] }),
  ],
);

export const itemLinks = pgTable(
  'item_links',
  {
    workspaceId: uuid('workspace_id').notNull(),
    fromRef: text('from_ref').notNull(),
    toRef: text('to_ref').notNull(),
    relation: text().notNull(),
    note: text(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.fromRef, table.relation, table.toRef, table.workspaceId] }),
  ],
);

export const bases = pgTable(
  'bases',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    name: text().notNull(),
    templateId: text('template_id'),
    ownerUserId: uuid('owner_user_id'),
    visibility: text().default('private').notNull(),
    privacy: text().default('private_no_train').notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.ownerUserId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const baseAccess = pgTable(
  'base_access',
  {
    workspaceId: uuid('workspace_id').notNull(),
    baseId: uuid('base_id').notNull(),
    subjectType: text('subject_type').notNull(),
    subjectId: uuid('subject_id').notNull(),
    role: text().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId, table.baseId], foreignColumns: [bases.id, bases.workspaceId] }).onDelete(
      'cascade',
    ),
    primaryKey({ columns: [table.baseId, table.subjectId, table.subjectType, table.workspaceId] }),
  ],
);

export const channelIdentities = pgTable(
  'channel_identities',
  {
    workspaceId: uuid('workspace_id').notNull(),
    bindingId: uuid('binding_id').notNull(),
    externalUserId: text('external_user_id').notNull(),
    userId: uuid('user_id').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.bindingId],
      foreignColumns: [channelBindings.id, channelBindings.workspaceId],
    }).onDelete('cascade'),
    primaryKey({ columns: [table.bindingId, table.externalUserId, table.workspaceId] }),
  ],
);

export const workspaceCounters = pgTable(
  'workspace_counters',
  {
    workspaceId: uuid('workspace_id').notNull(),
    month: date().notNull(),
    personId: uuid('person_id').notNull(),
    kind: text().notNull(),
    used: bigint({ mode: 'number' }).default(0).notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.kind, table.month, table.personId, table.workspaceId] }),
  ],
);

export const workspaceBudgets = pgTable(
  'workspace_budgets',
  {
    workspaceId: uuid('workspace_id').notNull(),
    day: date().notNull(),
    personId: uuid('person_id').notNull(),
    spentUsd: numeric('spent_usd', { precision: 12, scale: 6 }).default('0').notNull(),
    heldUsd: numeric('held_usd', { precision: 12, scale: 6 }).default('0').notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.day, table.personId, table.workspaceId] }),
  ],
);
