// Company features, from 0002_company.sql.
import { sql } from 'drizzle-orm';
import { bigint, boolean, foreignKey, integer, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { agents } from './agents.ts';
import { users, workspaces } from './people.ts';
import { bytea, instant } from './types.ts';

export const verifiedDomains = pgTable(
  'verified_domains',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    domain: text().notNull(),
    dnsToken: text('dns_token').notNull(),
    verifiedAt: instant('verified_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.domain] })],
);

export const ssoConnections = pgTable('sso_connections', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  kind: text({ enum: ['oidc', 'saml'] }).notNull(),
  issuer: text().notNull(),
  configJson: jsonb('config_json').notNull(),
  encSecret: bytea('enc_secret'),
  certificates: text().array().notNull().default([]),
  required: boolean().notNull().default(false),
  createdAt: instant('created_at').notNull().defaultNow(),
});

export const directoryLinks = pgTable('directory_links', {
  workspaceId: uuid('workspace_id')
    .primaryKey()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  tokenHash: bytea('token_hash').notNull(),
  groupRoles: jsonb('group_roles').notNull().default({}),
  lastSyncAt: instant('last_sync_at'),
});

export const retentionRules = pgTable(
  'retention_rules',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ofWhat: text('of_what', { enum: ['chats', 'log'] }).notNull(),
    agentId: uuid('agent_id'),
    keepDays: integer('keep_days'),
    setBy: uuid('set_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
  ],
);

export const legalHolds = pgTable('legal_holds', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  people: uuid().array().notNull(),
  setBy: uuid('set_by').references(() => users.id, { onDelete: 'set null' }),
  since: instant('since').notNull().defaultNow(),
  endedAt: instant('ended_at'),
});

export const siemTargets = pgTable(
  'siem_targets',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    url: text().notNull(),
    encSecret: bytea('enc_secret'),
    lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
    lastSentAt: instant('last_sent_at'),
    failingSince: instant('failing_since'),
    lastError: text('last_error'),
    pausedAt: instant('paused_at'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const dataJobs = pgTable('data_jobs', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  personId: uuid('person_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: text({ enum: ['export', 'import'] }).notNull(),
  ofWhat: text('of_what').notNull(),
  state: text({ enum: ['waiting', 'working', 'done', 'failed'] })
    .notNull()
    .default('waiting'),
  partsDone: text('parts_done').array().notNull().default([]),
  fileKey: text('file_key'),
  createdAt: instant('created_at').notNull().defaultNow(),
  endsAt: instant('ends_at'),
});
