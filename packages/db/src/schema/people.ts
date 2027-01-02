// People, the workspaces they are in, and what they chose there.
import { sql } from 'drizzle-orm';
import { bigint, boolean, integer, pgTable, primaryKey, smallint, text, time, uuid } from 'drizzle-orm/pg-core';
import { instant, usd } from './types.ts';

export const users = pgTable('users', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  email: text().notNull(),
  displayName: text('display_name').notNull(),
  emailVerified: boolean('email_verified').notNull().default(false),
  imageUrl: text('image_url'),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});

export const workspaces = pgTable('workspaces', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  slug: text().notNull(),
  name: text().notNull(),
  type: text({ enum: ['personal', 'team'] }).notNull(),
  plan: text({ enum: ['free', 'pro', 'team', 'company'] })
    .notNull()
    .default('free'),
  timeZone: text('time_zone').notNull().default('UTC'),
  instructions: text().notNull().default(''),
  monthCapUsd: usd('month_cap_usd').notNull(),
  dayCapUsd: usd('day_cap_usd').notNull(),
  taskCapUsd: usd('task_cap_usd').notNull(),
  monthlyPrivateMessages: integer('monthly_private_messages').default(300),
  monthlyComputerMs: bigint('monthly_computer_ms', { mode: 'number' }).default(7200000),
  monthlyBrowserMs: bigint('monthly_browser_ms', { mode: 'number' }).default(1800000),
  storageBytes: bigint('storage_bytes', { mode: 'number' }).default(1073741824),
  madeApps: integer('made_apps').default(3),
  computerStopMs: bigint('computer_stop_ms', { mode: 'number' }),
  browserStopMs: bigint('browser_stop_ms', { mode: 'number' }),
  egressAllowlist: text('egress_allowlist').array().notNull().default([]),
  membersMayAddTools: boolean('members_may_add_tools').notNull().default(false),
  leaverChats: text('leaver_chats', { enum: ['keep', 'delete'] })
    .notNull()
    .default('keep'),
  liveScreens: boolean('live_screens').notNull().default(true),
  stoppedAt: instant('stopped_at'),
  stopReason: text('stop_reason'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: instant('created_at').notNull().defaultNow(),
  allowFreeModels: boolean('allow_free_models').notNull().default(true),
  allowPublicApps: boolean('allow_public_apps').notNull().default(true),
  allowedProviders: text('allowed_providers').array(),
});

export const memberships = pgTable(
  'memberships',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text({ enum: ['owner', 'admin', 'member', 'guest'] }).notNull(),
    monthCapUsd: usd('month_cap_usd'),
    joinedAt: instant('joined_at').notNull().defaultNow(),
    lastSeenAt: instant('last_seen_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] })],
);

export const agreements = pgTable(
  'agreements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    document: text({ enum: ['terms', 'privacy'] }).notNull(),
    version: text().notNull(),
    at: instant('at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.document, table.version] })],
);

export const userSettings = pgTable(
  'user_settings',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    language: text().notNull().default('en'),
    timeZone: text('time_zone').notNull().default('UTC'),
    briefTime: time('brief_time').default('07:30:00'),
    briefDays: smallint('brief_days').array().notNull().default([1, 2, 3, 4, 5]),
    dayEndTime: time('day_end_time'),
    dayEndDays: smallint('day_end_days').array().notNull().default([1, 2, 3, 4, 5]),
    checkIns: text('check_ins', { enum: ['off', 'twice', 'two_hours'] })
      .notNull()
      .default('off'),
    quietFrom: time('quiet_from').default('22:00:00'),
    quietUntil: time('quiet_until').default('07:30:00'),
    notifyVia: text('notify_via').array().notNull().default(['web_push', 'phone']),
    notifyReady: text('notify_ready', { enum: ['mine', 'all', 'off'] })
      .notNull()
      .default('mine'),
    suggestTasks: boolean('suggest_tasks').notNull().default(true),
    theme: text({ enum: ['system', 'light', 'dark'] })
      .notNull()
      .default('system'),
    liveScreens: boolean('live_screens').notNull().default(true),
    pinnedBlocks: text('pinned_blocks').array().notNull().default([]),
    modelSources: text('model_sources').array().notNull().default(['house']),
    modelsOff: text('models_off').array().notNull().default([]),
    memoryOn: boolean('memory_on').notNull().default(true),
    habitsOn: boolean('habits_on').notNull().default(true),
    helpImprove: boolean('help_improve').notNull().default(false),
    sharePlace: boolean('share_place'),
    schedulesPausedAt: instant('schedules_paused_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] })],
);
