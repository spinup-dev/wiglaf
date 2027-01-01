-- One made app's own SQLite, actor ['appdb', workspaceId, artifactId]. Never the web name: once that's free, someone else may take it, and
-- they'd find the last owner's data. 5 MB and 10,000 operations a month on the Free plan.
CREATE TABLE kv (
  scope             TEXT NOT NULL CHECK (scope IN ('personal', 'shared')),
  owner             TEXT NOT NULL DEFAULT '',          -- the visitor. Empty for what all visitors share
  key               TEXT NOT NULL,
  value_json        TEXT NOT NULL CHECK (json_valid(value_json)),
  updated_at        INTEGER NOT NULL,
  PRIMARY KEY (scope, owner, key),
  CHECK ((scope = 'shared') = (owner = ''))
);
CREATE TABLE ops (month TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE consents (                                -- a visitor let this app use one of their own connections
  viewer_id         TEXT NOT NULL,
  connection_id     TEXT NOT NULL,
  tool              TEXT NOT NULL,
  granted_at        INTEGER NOT NULL,
  PRIMARY KEY (viewer_id, connection_id, tool)
);
CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO schema_version VALUES (1, 1);
