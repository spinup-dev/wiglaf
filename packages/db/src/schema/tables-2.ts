import { sql } from 'drizzle-orm';
import { boolean, foreignKey, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './tables-1.ts';
import { bytea } from './types.ts';

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true, mode: 'string' }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true, mode: 'string' }),
    scope: text(),
    password: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade')],
);

export const authPasskeys = pgTable(
  'auth_passkeys',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    name: text(),
    publicKey: text('public_key').notNull(),
    credentialId: text('credential_id').notNull(),
    counter: integer().notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: boolean('backed_up').notNull(),
    transports: text(),
    aaguid: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade')],
);

export const authVerifications = pgTable('auth_verifications', {
  id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const publishedSites = pgTable(
  'published_sites',
  {
    slug: text().primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    artifactId: text('artifact_id').notNull(),
    version: integer().notNull(),
    versionHash: text('version_hash').notNull(),
    r2ManifestKey: text('r2_manifest_key').notNull(),
    visibility: text().default('private').notNull(),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true, mode: 'string' }).notNull(),
    approvalId: text('approval_id').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    customDomain: text('custom_domain'),
    domainVerifiedAt: timestamp('domain_verified_at', { withTimezone: true, mode: 'string' }),
    takenDownAt: timestamp('taken_down_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.approvedBy], foreignColumns: [users.id] }),
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
  ],
);

export const marketplaceItems = pgTable(
  'marketplace_items',
  {
    id: text().primaryKey().notNull(),
    kind: text().notNull(),
    name: text().notNull(),
    line: text().notNull(),
    authorUserId: uuid('author_user_id'),
    latestVersion: text('latest_version'),
    installCount: integer('install_count').default(0).notNull(),
    visibility: text().default('org_only').notNull(),
    ownerWorkspaceId: uuid('owner_workspace_id'),
    trust: text().default('unverified').notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.authorUserId], foreignColumns: [users.id] }),
    foreignKey({ columns: [table.ownerWorkspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
  ],
);

export const reports = pgTable(
  'reports',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    kind: text().notNull(),
    workspaceId: uuid('workspace_id'),
    personId: uuid('person_id'),
    about: text().notNull(),
    body: text().default('').notNull(),
    good: boolean(),
    traceId: text('trace_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }),
  ],
);

export const subscriptions = pgTable(
  'subscriptions',
  {
    workspaceId: uuid('workspace_id').primaryKey().notNull(),
    provider: text().notNull(),
    externalId: text('external_id').notNull(),
    status: text().notNull(),
    seats: integer().default(1).notNull(),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true, mode: 'string' }),
    renewsAt: timestamp('renews_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade')],
);

export const devices = pgTable(
  'devices',
  {
    id: uuid().default(sql`uuidv7()`).primaryKey().notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    kind: text().notNull(),
    platform: text(),
    name: text().notNull(),
    publicKey: bytea('public_key'),
    tokenHash: bytea('token_hash'),
    extensionId: text('extension_id'),
    encPushToken: bytea('enc_push_token'),
    allowedJson: jsonb('allowed_json')
      .default({ apps: [], models: false, screen: false, folders: [], messages: false })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'string' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
  ],
);
