-- One shared channel's own SQLite, actor ['room', workspaceId, agentId]. It holds what people say to each other, and nothing else.
-- Who may enter and which helpers were let in is in Postgres (agents, agent_members, channel_helpers). The channel's work, files, tasks and
-- memory are in its agent, ['agent', workspaceId, agentId], with the same id and the whole of agent.sql. The room passes a mention on to that
-- agent and shows its answer. A private channel has only the agent. Turn on foreign keys first: PRAGMA foreign_keys = ON;
CREATE TABLE messages (
  n                 INTEGER PRIMARY KEY,               -- for the word index
  id                TEXT NOT NULL UNIQUE,
  author_kind       TEXT NOT NULL CHECK (author_kind IN ('person', 'agent', 'guest')),
  author_id         TEXT NOT NULL,                     -- a guest: '<binding>:<their id in the other app>'
  helper_id         TEXT,
  for_user          TEXT,                              -- "Quill, for Lina"
  author_name       TEXT,                              -- a guest has no row anywhere else
  turn_id           TEXT,                              -- the turn in the channel's agent that wrote it
  parts_json        TEXT NOT NULL CHECK (json_valid(parts_json)),       -- MessagePart[]
  plain_text        TEXT NOT NULL DEFAULT '',          -- for search. Filled in when the message is complete, emptied when it's removed
  reply_to          TEXT REFERENCES messages(id) ON DELETE SET NULL,
  mentions_json     TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(mentions_json)),
  state             TEXT NOT NULL DEFAULT 'complete' CHECK (state IN ('streaming', 'complete', 'stopped', 'failed', 'removed')),
  client_key        TEXT UNIQUE,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);
CREATE INDEX idx_room_messages ON messages (created_at);
CREATE VIRTUAL TABLE messages_fts USING fts5(plain_text, content='messages', content_rowid='n');
CREATE TRIGGER messages_ai AFTER INSERT ON messages BEGIN INSERT INTO messages_fts(rowid, plain_text) VALUES (new.n, new.plain_text); END;
CREATE TRIGGER messages_ad AFTER DELETE ON messages BEGIN INSERT INTO messages_fts(messages_fts, rowid, plain_text) VALUES ('delete', old.n, old.plain_text); END;
CREATE TRIGGER messages_au AFTER UPDATE OF plain_text ON messages BEGIN
  INSERT INTO messages_fts(messages_fts, rowid, plain_text) VALUES ('delete', old.n, old.plain_text);
  INSERT INTO messages_fts(rowid, plain_text) VALUES (new.n, new.plain_text); END;
CREATE TABLE reactions (
  message_id        TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  by_id             TEXT NOT NULL,
  mark              TEXT NOT NULL,                     -- an emoji's name, or a vote: 'vote:glasshouse'
  at                INTEGER NOT NULL,
  PRIMARY KEY (message_id, by_id, mark)
);
CREATE TABLE read_marks (user_id TEXT PRIMARY KEY, last_seq INTEGER NOT NULL);
CREATE TABLE ui_events (                               -- as in agent.sql
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  type              TEXT NOT NULL,
  ref_id            TEXT NOT NULL,
  payload_json      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  created_at        INTEGER NOT NULL
);
CREATE TABLE done_commands (                           -- as in agent.sql
  key               TEXT PRIMARY KEY,
  type              TEXT NOT NULL,
  input_hash        TEXT NOT NULL,
  answer_json       TEXT CHECK (answer_json IS NULL OR json_valid(answer_json)),
  undo_json         TEXT CHECK (undo_json IS NULL OR json_valid(undo_json)),
  undone_at         INTEGER,
  at                INTEGER NOT NULL
);
CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO schema_version VALUES (1, 1);
