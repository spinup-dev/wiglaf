// Messages that come in from outside, and notices that go out.
import { sql } from 'drizzle-orm';
import { foreignKey, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { agents } from './agents.ts';
import { users, workspaces } from './people.ts';
import { bytea, instant } from './types.ts';

export const channelBindings = pgTable(
  'channel_bindings',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id'),
    provider: text({ enum: ['telegram', 'whatsapp', 'slack', 'discord', 'email', 'imessage', 'voice'] }).notNull(),
    externalId: text('external_id'),
    urlTokenHash: bytea('url_token_hash'),
    encCredentials: bytea('enc_credentials'),
    status: text({ enum: ['active', 'signed_out', 'off'] })
      .notNull()
      .default('active'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
  ],
);

export const channelIdentities = pgTable(
  'channel_identities',
  {
    workspaceId: uuid('workspace_id').notNull(),
    bindingId: uuid('binding_id').notNull(),
    externalUserId: text('external_user_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    verifiedAt: instant('verified_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.bindingId, table.externalUserId] }),
    foreignKey({
      columns: [table.workspaceId, table.bindingId],
      foreignColumns: [channelBindings.workspaceId, channelBindings.id],
    }).onDelete('cascade'),
  ],
);

export const inboundMessages = pgTable(
  'inbound_messages',
  {
    workspaceId: uuid('workspace_id').notNull(),
    bindingId: uuid('binding_id').notNull(),
    externalMessageId: text('external_message_id').notNull(),
    receivedAt: instant('received_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.bindingId, table.externalMessageId] }),
    foreignKey({
      columns: [table.workspaceId, table.bindingId],
      foreignColumns: [channelBindings.workspaceId, channelBindings.id],
    }).onDelete('cascade'),
  ],
);

export const notifications = pgTable('notifications', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  reason: text({ enum: ['needs_you', 'unclear', 'ready', 'signed_out', 'urgent'] }).notNull(),
  ref: text().notNull(),
  dedupeKey: text('dedupe_key').notNull(),
  sendAfter: instant('send_after').notNull().defaultNow(),
  sentAt: instant('sent_at'),
  handledAt: instant('handled_at'),
});
