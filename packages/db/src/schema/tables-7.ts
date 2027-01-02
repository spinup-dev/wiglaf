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
  time,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users, workspaces } from './tables-1.ts';
import { marketplaceItems } from './tables-2.ts';
import { bytea } from './types.ts';

export const marketplaceVersions = pgTable(
  'marketplace_versions',
  {
    itemId: text('item_id').notNull(),
    version: text().notNull(),
    r2BundleKey: text('r2_bundle_key').notNull(),
    bundleSha256: text('bundle_sha256').notNull(),
    permissions: text().array().default(['']).notNull(),
    network: text().array().default(['']).notNull(),
    signer: text(),
    scanStatus: text('scan_status').default('pending').notNull(),
    report: jsonb().default({}).notNull(),
    readBy: text('read_by'),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.itemId], foreignColumns: [marketplaceItems.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.itemId, table.version] }),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    workspaceId: uuid('workspace_id').notNull(),
    seq: bigint({ mode: 'number' }).notNull(),
    at: timestamp({ withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    actorType: text('actor_type').notNull(),
    actorId: text('actor_id').notNull(),
    onBehalfOf: uuid('on_behalf_of'),
    action: text().notNull(),
    target: text(),
    approvalId: text('approval_id'),
    detailJson: jsonb('detail_json').default({}).notNull(),
    prevHash: bytea('prev_hash').notNull(),
    thisHash: bytea('this_hash').notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }),
    primaryKey({ columns: [table.seq, table.workspaceId] }),
  ],
);

export const pluginInstalls = pgTable(
  'plugin_installs',
  {
    id: uuid().default(sql`uuidv7()`).notNull(),
    workspaceId: uuid('workspace_id').notNull(),
    personId: uuid('person_id'),
    itemId: text('item_id').notNull(),
    version: text().notNull(),
    bundleSha256: text('bundle_sha256').notNull(),
    source: text().notNull(),
    grantedPermissions: text('granted_permissions').array().notNull(),
    network: text().array().default(['']).notNull(),
    signer: text(),
    approvedBy: uuid('approved_by'),
    approvalId: text('approval_id').notNull(),
    installedAt: timestamp('installed_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    disabledAt: timestamp('disabled_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.personId], foreignColumns: [users.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.approvedBy], foreignColumns: [users.id] }),
    primaryKey({ columns: [table.id, table.workspaceId] }),
  ],
);

export const userSettings = pgTable(
  'user_settings',
  {
    workspaceId: uuid('workspace_id').notNull(),
    userId: uuid('user_id').notNull(),
    language: text().default('en').notNull(),
    timeZone: text('time_zone').default('UTC').notNull(),
    briefTime: time('brief_time').default('07:30:00'),
    briefDays: smallint('brief_days').array().default([1, 2, 3, 4, 5]).notNull(),
    dayEndTime: time('day_end_time'),
    dayEndDays: smallint('day_end_days').array().default([1, 2, 3, 4, 5]).notNull(),
    checkIns: text('check_ins').default('off').notNull(),
    quietFrom: time('quiet_from').default('22:00:00'),
    quietUntil: time('quiet_until').default('07:30:00'),
    notifyVia: text('notify_via').array().default(['web_push', 'phone']).notNull(),
    notifyReady: text('notify_ready').default('mine').notNull(),
    suggestTasks: boolean('suggest_tasks').default(true).notNull(),
    theme: text().default('system').notNull(),
    liveScreens: boolean('live_screens').default(true).notNull(),
    pinnedBlocks: text('pinned_blocks').array().default(['']).notNull(),
    modelSources: text('model_sources').array().default(['house']).notNull(),
    modelsOff: text('models_off').array().default(['']).notNull(),
    memoryOn: boolean('memory_on').default(true).notNull(),
    habitsOn: boolean('habits_on').default(true).notNull(),
    helpImprove: boolean('help_improve').default(false).notNull(),
    sharePlace: boolean('share_place'),
    schedulesPausedAt: timestamp('schedules_paused_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({ columns: [table.workspaceId], foreignColumns: [workspaces.id] }).onDelete('cascade'),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete('cascade'),
    primaryKey({ columns: [table.userId, table.workspaceId] }),
  ],
);
