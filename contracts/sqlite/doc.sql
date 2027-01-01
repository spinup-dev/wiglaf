-- One open document, actor ['doc', workspaceId, artifactId]. It's there while people and helpers write together, and holds what isn't in a
-- saved version yet. The versions themselves are in the agent the file belongs to (artifact_versions).
-- Every change is written down before the others see it, so a crash loses no word. Changes are Yjs: in any order, and twice, they give the same text.
CREATE TABLE updates (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  body              BLOB NOT NULL,                     -- one Yjs update, as it came
  by_id             TEXT NOT NULL,                     -- 'person:<id>' or 'helper:<id>'
  at                INTEGER NOT NULL
);
-- All changes up to up_to_seq, joined. In one transaction: write this row, then delete those updates. So opening a long document stays fast.
CREATE TABLE snapshot (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  state             BLOB NOT NULL,                     -- the whole Yjs document
  up_to_seq         INTEGER NOT NULL,
  saved_n           INTEGER NOT NULL,                  -- the last version that was saved from it, and its hash. Something newer elsewhere is a CONFLICT
  saved_hash        TEXT NOT NULL,
  at                INTEGER NOT NULL
);
CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO schema_version VALUES (1, 1);
