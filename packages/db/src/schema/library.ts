// The list behind Library, customer lists, and made apps that are online.
import { sql } from 'drizzle-orm';
import { bigint, foreignKey, integer, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { agents } from './agents.ts';
import { users, workspaces } from './people.ts';
import { bytea, instant, tsvector } from './types.ts';

export const bases = pgTable(
  'bases',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    templateId: text('template_id'),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'cascade' }),
    visibility: text({ enum: ['private', 'members', 'workspace'] })
      .notNull()
      .default('private'),
    privacy: text({ enum: ['public', 'private_no_train'] })
      .notNull()
      .default('private_no_train'),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.id] })],
);

export const baseAccess = pgTable(
  'base_access',
  {
    workspaceId: uuid('workspace_id').notNull(),
    baseId: uuid('base_id').notNull(),
    subjectType: text('subject_type', { enum: ['person', 'agent'] }).notNull(),
    subjectId: uuid('subject_id').notNull(),
    role: text({ enum: ['read', 'propose', 'write', 'manage'] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.baseId, table.subjectType, table.subjectId] }),
    foreignKey({ columns: [table.workspaceId, table.baseId], foreignColumns: [bases.workspaceId, bases.id] }).onDelete(
      'cascade',
    ),
  ],
);

export const libraryItems = pgTable(
  'library_items',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ref: text().notNull(),
    blockId: text('block_id').notNull(),
    itemType: text('item_type').notNull(),
    title: text().notNull(),
    line: text(),
    madeBy: text('made_by'),
    helperId: uuid('helper_id'),
    thumbKey: text('thumb_key'),
    liveUrl: text('live_url'),
    bytes: bigint({ mode: 'number' }).notNull().default(0),
    bodyText: text('body_text'),
    agentId: uuid('agent_id'),
    baseId: uuid('base_id'),
    updatedAt: instant('updated_at').notNull(),
    deletedAt: instant('deleted_at'),
    words: tsvector('words').generatedAlwaysAs(
      sql`(setweight(to_tsvector('simple'::regconfig, title), 'A'::"char") || setweight(to_tsvector('simple'::regconfig, COALESCE(body_text, ''::text)), 'B'::"char"))`,
    ),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.ref] }),
    foreignKey({
      columns: [table.workspaceId, table.agentId],
      foreignColumns: [agents.workspaceId, agents.id],
    }).onDelete('cascade'),
    foreignKey({ columns: [table.workspaceId, table.baseId], foreignColumns: [bases.workspaceId, bases.id] }).onDelete(
      'cascade',
    ),
  ],
);

export const itemLinks = pgTable(
  'item_links',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    fromRef: text('from_ref').notNull(),
    toRef: text('to_ref').notNull(),
    relation: text().notNull(),
    note: text(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.fromRef, table.toRef, table.relation] })],
);

export const itemShares = pgTable(
  'item_shares',
  {
    id: uuid().notNull().default(sql`uuidv7()`),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ref: text().notNull(),
    withKind: text('with_kind', { enum: ['person', 'channel', 'workspace', 'link'] }).notNull(),
    withId: uuid('with_id'),
    tokenHash: bytea('token_hash'),
    may: text({ enum: ['see', 'comment', 'change'] })
      .notNull()
      .default('see'),
    sharedBy: uuid('shared_by').references(() => users.id, { onDelete: 'set null' }),
    approvalId: text('approval_id'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    foreignKey({
      columns: [table.workspaceId, table.ref],
      foreignColumns: [libraryItems.workspaceId, libraryItems.ref],
    }).onDelete('cascade'),
  ],
);

export const publishedSites = pgTable('published_sites', {
  slug: text().primaryKey(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  agentId: uuid('agent_id').notNull(),
  artifactId: text('artifact_id').notNull(),
  version: integer().notNull(),
  versionHash: text('version_hash').notNull(),
  r2ManifestKey: text('r2_manifest_key').notNull(),
  visibility: text({ enum: ['public', 'workspace', 'private'] })
    .notNull()
    .default('private'),
  approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
  approvedAt: instant('approved_at').notNull(),
  approvalId: text('approval_id').notNull(),
  publishedAt: instant('published_at').notNull().defaultNow(),
  customDomain: text('custom_domain'),
  domainVerifiedAt: instant('domain_verified_at'),
  takenDownAt: instant('taken_down_at'),
});
