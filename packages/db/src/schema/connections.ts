// What a person or a workspace is connected to, and the keys and devices that open a door from outside.
import { sql } from 'drizzle-orm';
import { boolean, foreignKey, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { agents, helpers } from './agents.ts';
import { users, workspaces } from './people.ts';
import { bytea, instant } from './types.ts';

export const mcpServers = pgTable(
  'mcp_servers',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    id: uuid().notNull().default(sql`uuidv7()`),
    name: text().notNull(),
    url: text().notNull(),
    auth: text({ enum: ['none', 'oauth', 'key'] }).notNull(),
    toolsHash: text('tools_hash'),
    fromItem: text('from_item'),
    addedBy: uuid('added_by').references(() => users.id, { onDelete: 'set null' }),
    addedAt: instant('added_at').notNull().defaultNow(),
    disabledAt: instant('disabled_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const vaultConnections = pgTable(
  'vault_connections',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    visibility: text({ enum: ['private', 'workspace'] })
      .notNull()
      .default('private'),
    provider: text().notNull(),
    mcpServerId: uuid('mcp_server_id'),
    accountLabel: text('account_label').notNull(),
    externalAccountId: text('external_account_id').notNull(),
    status: text({ enum: ['active', 'signed_out', 'off'] })
      .notNull()
      .default('active'),
    statusSince: instant('status_since').notNull().defaultNow(),
    lastUsedAt: instant('last_used_at'),
    limitsJson: jsonb('limits_json').notNull().default({}),
    privacyTier: text('privacy_tier', { enum: ['public', 'private_no_train'] })
      .notNull()
      .default('private_no_train'),
    allowPublicFree: boolean('allow_public_free').notNull().default(false),
    encAccessToken: bytea('enc_access_token').notNull(),
    encRefreshToken: bytea('enc_refresh_token'),
    tokenExpiresAt: instant('token_expires_at'),
    scopes: text().array().notNull().default([]),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.mcpServerId],
      foreignColumns: [mcpServers.workspaceId, mcpServers.id],
    }).onDelete('cascade'),
  ],
);

export const connectionHelpers = pgTable(
  'connection_helpers',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => vaultConnections.id, { onDelete: 'cascade' }),
    helperId: uuid('helper_id'),
    may: text({ enum: ['read', 'ask'] })
      .notNull()
      .default('read'),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.helperId],
      foreignColumns: [helpers.workspaceId, helpers.id],
    }).onDelete('cascade'),
  ],
);

export const userByoKeys = pgTable('user_byo_keys', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  shared: boolean().notNull().default(false),
  provider: text().notNull(),
  baseUrl: text('base_url'),
  encApiKey: bytea('enc_api_key').notNull(),
  isNoTrain: boolean('is_no_train').notNull().default(false),
  verifiedAt: instant('verified_at'),
  createdAt: instant('created_at').notNull().defaultNow(),
});

export const apiKeys = pgTable('api_keys', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  principalType: text('principal_type', { enum: ['person', 'agent'] }).notNull(),
  principalId: uuid('principal_id').notNull(),
  name: text().notNull(),
  keyHash: bytea('key_hash').notNull(),
  lastFour: text('last_four').notNull(),
  scopes: text().array().notNull(),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: instant('created_at').notNull().defaultNow(),
  expiresAt: instant('expires_at'),
  lastUsedAt: instant('last_used_at'),
  revokedAt: instant('revoked_at'),
});

export const devices = pgTable('devices', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: text({ enum: ['phone', 'browser', 'companion', 'extension'] }).notNull(),
  platform: text({ enum: ['ios', 'android', 'mac', 'windows', 'linux'] }),
  name: text().notNull(),
  publicKey: bytea('public_key'),
  tokenHash: bytea('token_hash'),
  extensionId: text('extension_id'),
  encPushToken: bytea('enc_push_token'),
  allowedJson: jsonb('allowed_json')
    .notNull()
    .default({ apps: [], models: false, screen: false, folders: [], messages: false }),
  createdAt: instant('created_at').notNull().defaultNow(),
  lastSeenAt: instant('last_seen_at'),
  revokedAt: instant('revoked_at'),
});

export const oneTimeCodes = pgTable(
  'one_time_codes',
  {
    codeHash: bytea('code_hash').primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    forWhat: text('for_what').notNull(),
    agentId: uuid('agent_id'),
    detailJson: jsonb('detail_json').notNull().default({}),
    encSecret: bytea('enc_secret'),
    expiresAt: instant('expires_at').notNull().default(sql`(now() + '00:10:00'::interval)`),
    usedAt: instant('used_at'),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
  ],
);
