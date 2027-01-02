import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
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
import { bytea } from './types.ts';

export const users = pgTable('users', {
  id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
  email: text().notNull(),
  displayName: text('display_name').notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    slug: text().notNull(),
    name: text().notNull(),
    type: text().notNull(),
    plan: text().default('free').notNull(),
    timeZone: text('time_zone').default('UTC').notNull(),
    instructions: text().default('').notNull(),
    monthCapUsd: numeric('month_cap_usd', { precision: 12, scale: 6 }).notNull(),
    dayCapUsd: numeric('day_cap_usd', { precision: 12, scale: 6 }).notNull(),
    taskCapUsd: numeric('task_cap_usd', { precision: 12, scale: 6 }).notNull(),
    monthlyPrivateMessages: integer('monthly_private_messages').default(300),
    monthlyComputerMs: bigint('monthly_computer_ms', { mode: 'number' }).default(7200000),
    monthlyBrowserMs: bigint('monthly_browser_ms', { mode: 'number' }).default(1800000),
    storageBytes: bigint('storage_bytes', { mode: 'number' }).default(1073741824),
    madeApps: integer('made_apps').default(3),
    computerStopMs: bigint('computer_stop_ms', { mode: 'number' }),
    browserStopMs: bigint('browser_stop_ms', { mode: 'number' }),
    egressAllowlist: text('egress_allowlist').array().default(['']).notNull(),
    membersMayAddTools: boolean('members_may_add_tools').default(false).notNull(),
    leaverChats: text('leaver_chats').default('keep').notNull(),
    liveScreens: boolean('live_screens').default(true).notNull(),
    stoppedAt: timestamp('stopped_at', { withTimezone: true, mode: 'string' }),
    stopReason: text('stop_reason'),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    allowFreeModels: boolean('allow_free_models').default(true).notNull(),
    allowPublicApps: boolean('allow_public_apps').default(true).notNull(),
    allowedProviders: text('allowed_providers').array(),
  },
  (table) => [foreignKey({ columns: [table.createdBy], foreignColumns: [users.id] })],
);

export const mcpServers = pgTable(
  'mcp_servers',
  {
    workspaceId: uuid('workspace_id').notNull(),
    id: uuid().default(sql`uuidv7()`).notNull(),
    name: text().notNull(),
    url: text().notNull(),
    auth: text().notNull(),
    toolsHash: text('tools_hash'),
    fromItem: text('from_item'),
    addedBy: uuid('added_by'),
    addedAt: timestamp('added_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    disabledAt: timestamp('disabled_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.addedBy], foreignColumns: [users.id] }),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const vaultConnections = pgTable(
  'vault_connections',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    ownerUserId: uuid('owner_user_id').notNull(),
    visibility: text().default('private').notNull(),
    provider: text().notNull(),
    mcpServerId: uuid('mcp_server_id'),
    accountLabel: text('account_label').notNull(),
    externalAccountId: text('external_account_id').notNull(),
    status: text().default('active').notNull(),
    statusSince: timestamp('status_since', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'string' }),
    limitsJson: jsonb('limits_json').default({}).notNull(),
    privacyTier: text('privacy_tier').default('private_no_train').notNull(),
    allowPublicFree: boolean('allow_public_free').default(false).notNull(),
    encAccessToken: bytea('enc_access_token').notNull(),
    encRefreshToken: bytea('enc_refresh_token'),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true, mode: 'string' }),
    scopes: text().array().default(['']).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.ownerUserId], foreignColumns: [users.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.mcpServerId],
      foreignColumns: [mcpServers.id, mcpServers.workspaceId],
    }).onDelete('cascade'),
  ],
);

export const helpers = pgTable(
  'helpers',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    ownerUserId: uuid('owner_user_id'),
    name: text().notNull(),
    trade: text().notNull(),
    job: text().notNull(),
    short: text().notNull(),
    instructions: text().default('').notNull(),
    tools: text().array().default(['']).notNull(),
    modelClass: text('model_class').default('frontier').notNull(),
    modelOrder: text('model_order').array().default(['']).notNull(),
    runCapUsd: numeric('run_cap_usd', { precision: 12, scale: 6 }).default('2').notNull(),
    paused: boolean().default(false).notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.ownerUserId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const connectionHelpers = pgTable(
  'connection_helpers',
  {
    workspaceId: uuid('workspace_id').notNull(),
    connectionId: uuid('connection_id').notNull(),
    helperId: uuid('helper_id'),
    may: text().default('read').notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.connectionId], foreignColumns: [vaultConnections.id] }).onDelete('cascade'),
    foreignKey({
      columns: [table.workspaceId, table.helperId],
      foreignColumns: [helpers.id, helpers.workspaceId],
    }).onDelete('cascade'),
  ],
);

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    token: text().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade')],
);
