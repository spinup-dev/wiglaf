// The marketplace, what is installed from it, blocks that are on, and what people report.
import { sql } from 'drizzle-orm';
import { boolean, integer, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { users, workspaces } from './people.ts';
import { instant } from './types.ts';

export const marketplaceItems = pgTable('marketplace_items', {
  id: text().primaryKey(),
  kind: text({ enum: ['skill', 'plugin', 'mcp_connector', 'agent_template', 'artifact_template'] }).notNull(),
  name: text().notNull(),
  line: text().notNull(),
  authorUserId: uuid('author_user_id').references(() => users.id, { onDelete: 'set null' }),
  latestVersion: text('latest_version'),
  installCount: integer('install_count').notNull().default(0),
  visibility: text({ enum: ['public', 'org_only'] })
    .notNull()
    .default('org_only'),
  ownerWorkspaceId: uuid('owner_workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  trust: text({ enum: ['verified', 'community', 'unverified'] })
    .notNull()
    .default('unverified'),
  revokedAt: instant('revoked_at'),
});

export const marketplaceVersions = pgTable(
  'marketplace_versions',
  {
    itemId: text('item_id')
      .notNull()
      .references(() => marketplaceItems.id, { onDelete: 'cascade' }),
    version: text().notNull(),
    r2BundleKey: text('r2_bundle_key').notNull(),
    bundleSha256: text('bundle_sha256').notNull(),
    permissions: text().array().notNull().default([]),
    network: text().array().notNull().default([]),
    signer: text(),
    scanStatus: text('scan_status', { enum: ['pending', 'passed', 'flagged', 'blocked'] })
      .notNull()
      .default('pending'),
    report: jsonb().notNull().default({}),
    readBy: text('read_by'),
    readAt: instant('read_at'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.version] })],
);

export const pluginInstalls = pgTable(
  'plugin_installs',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    personId: uuid('person_id').references(() => users.id, { onDelete: 'cascade' }),
    itemId: text('item_id').notNull(),
    version: text().notNull(),
    bundleSha256: text('bundle_sha256').notNull(),
    source: text({ enum: ['catalog', 'custom_url'] }).notNull(),
    grantedPermissions: text('granted_permissions').array().notNull(),
    network: text().array().notNull().default([]),
    signer: text(),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    approvalId: text('approval_id').notNull(),
    installedAt: instant('installed_at').notNull().defaultNow(),
    disabledAt: instant('disabled_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const workspaceBlocks = pgTable(
  'workspace_blocks',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    blockId: text('block_id').notNull(),
    version: text().notNull(),
    enabled: boolean().notNull().default(true),
    settingsJson: jsonb('settings_json').notNull().default({}),
    changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
    changedAt: instant('changed_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.blockId] })],
);

export const reports = pgTable('reports', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  kind: text({ enum: ['answer', 'site', 'tool', 'help', 'rating'] }).notNull(),
  workspaceId: uuid('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
  personId: uuid('person_id').references(() => users.id, { onDelete: 'set null' }),
  about: text().notNull(),
  body: text().notNull().default(''),
  good: boolean(),
  traceId: text('trace_id'),
  createdAt: instant('created_at').notNull().defaultNow(),
  closedAt: instant('closed_at'),
});
