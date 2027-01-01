-- One base's own SQLite (the Records block), actor ['base', workspaceId, baseId]. Who may open it, and how private it is, is in Postgres (bases, base_access).
-- Turn on foreign keys first: PRAGMA foreign_keys = ON;

CREATE TABLE base_tables (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  position      INTEGER NOT NULL
);
CREATE TABLE base_fields (
  id            TEXT PRIMARY KEY,
  table_id      TEXT NOT NULL REFERENCES base_tables(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('text', 'number', 'money', 'date', 'choice', 'person', 'link', 'file', 'yes_no')),
  options_json  TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(options_json)),
  agent_access  TEXT NOT NULL DEFAULT 'write' CHECK (agent_access IN ('write', 'propose', 'read', 'hidden')),
  position      INTEGER NOT NULL
);
CREATE TABLE base_records (
  id            TEXT PRIMARY KEY,
  table_id      TEXT NOT NULL REFERENCES base_tables(id) ON DELETE CASCADE,
  values_json   TEXT NOT NULL CHECK (json_valid(values_json)),   -- { field_id: value }
  revision      INTEGER NOT NULL DEFAULT 1,                      -- a stale write is refused, never merged silently
  source        TEXT,                                            -- 'stripe', 'hubspot': that field set is read only here
  source_ref    TEXT,
  updated_at    INTEGER NOT NULL,
  deleted_at    INTEGER,
  UNIQUE (table_id, source, source_ref)                          -- one customer of theirs can stand in two tables here
);
CREATE INDEX base_records_by_table ON base_records (table_id, updated_at) WHERE deleted_at IS NULL;
CREATE TABLE base_views (
  id            TEXT PRIMARY KEY,
  table_id      TEXT NOT NULL REFERENCES base_tables(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('table', 'board', 'calendar', 'form')),
  query_json    TEXT NOT NULL CHECK (json_valid(query_json))
);
CREATE TABLE base_proposals (                                    -- what the agent wants to change, as one batch
  id            TEXT PRIMARY KEY,
  approval_id   TEXT NOT NULL UNIQUE,                            -- the same approval card as everything else, in the agent of the person who decides
  asked_by      TEXT NOT NULL,                                   -- which agent
  changes_json  TEXT NOT NULL CHECK (json_valid(changes_json)),  -- [{ record_id, base_revision, before, after }]
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'applied', 'refused', 'stale')),
  created_at    INTEGER NOT NULL
);
CREATE TABLE base_activity (                                     -- what happened. Its seq is also what open screens follow
  seq           INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id     TEXT NOT NULL,
  by_type       TEXT NOT NULL CHECK (by_type IN ('person', 'agent', 'source')),
  by_id         TEXT NOT NULL,
  change_json   TEXT NOT NULL CHECK (json_valid(change_json)),   -- { before, after }, which is also what Undo needs
  at            INTEGER NOT NULL
);
CREATE INDEX base_activity_by_record ON base_activity (record_id, seq);
CREATE TABLE done_commands (                                     -- as in agent.sql
  key           TEXT PRIMARY KEY,
  type          TEXT NOT NULL,
  input_hash    TEXT NOT NULL,
  answer_json   TEXT CHECK (answer_json IS NULL OR json_valid(answer_json)),
  undo_json     TEXT CHECK (undo_json IS NULL OR json_valid(undo_json)),
  undone_at     INTEGER,
  at            INTEGER NOT NULL
);
CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO schema_version VALUES (1, 1);
