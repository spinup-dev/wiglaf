-- One agent's own SQLite, whole. Runs when the actor is created. Actor ['agent', workspaceId, agentId]: a person's agent, or a channel's.
-- Rivet opens the file. Turn on foreign keys first: PRAGMA foreign_keys = ON;
--
-- Ids of a hand, a helper and a base come from Postgres (UUIDv7). All other ids here are ULIDs. Times are milliseconds, UTC.
-- Every privacy column starts at 'private_no_train', so a forgotten one never sends private text to a free model.
-- Tables that a word index follows have a number of their own (n). SQLite may give a plain row another rowid when it tidies up the
-- file (VACUUM), and the index would then point at other people's words.

-- ==== chats and turns
CREATE TABLE channels (                                -- the chats in this agent. What people call a channel is an agent of its own
  id                TEXT PRIMARY KEY,                  -- 'main' | 'temp_<id>'
  kind              TEXT NOT NULL CHECK (kind IN ('main', 'temporary')),
  title             TEXT NOT NULL,
  instructions      TEXT NOT NULL DEFAULT '',          -- a channel's own instructions stand on the 'main' row of its agent
  ends_at           INTEGER,                           -- a temporary chat goes then, or as soon as the person closes it
  created_at        INTEGER NOT NULL,
  CHECK ((kind = 'main') = (id = 'main')),
  CHECK ((kind = 'temporary') = (ends_at IS NOT NULL))
);
-- "DELETE FROM channels WHERE id = ?" takes everything of a temporary chat with it: messages, turns, steps, tasks, files, events, search.
-- The bodies of its files and their rows in library_items go first, since only this file knows their names.

CREATE TABLE turns (
  id                TEXT PRIMARY KEY,
  channel_id        TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  task_id           TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  person_id         TEXT NOT NULL,                     -- who asked. In a channel's agent that's a different person each time, and the cost goes under their name
  state             TEXT NOT NULL CHECK (state IN ('idle', 'assembling', 'calling_model', 'checking', 'running_tool', 'completed', 'failed', 'unclear')),   -- a turn never waits for a person
  outcome           TEXT CHECK (outcome IN ('done', 'failed', 'aborted', 'unclear')),
  privacy_taint     TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy_taint IN ('public', 'private_no_train')),   -- the strictest thing it has read
  model_used        TEXT,
  prompt_tokens     INTEGER NOT NULL DEFAULT 0,
  cached_tokens     INTEGER NOT NULL DEFAULT 0,
  output_tokens     INTEGER NOT NULL DEFAULT 0,
  spent_usd         REAL NOT NULL DEFAULT 0,
  resumes_approval  TEXT REFERENCES approvals(id) ON DELETE SET NULL,   -- set on the turn that a yes starts. It runs only that act
  helper_run_id     TEXT REFERENCES helper_runs(id) ON DELETE SET NULL, -- set when a helper, not the main agent, does this turn
  created_at        INTEGER NOT NULL,
  completed_at      INTEGER
);
-- Two devices can say yes in the same moment. The second turn for one card is refused here, so nothing is sent twice.
CREATE UNIQUE INDEX one_turn_for_a_yes ON turns (resumes_approval) WHERE resumes_approval IS NOT NULL;
CREATE INDEX idx_turns_channel ON turns (channel_id, created_at);

-- What was done, step by step, each written before the next begins.
-- After 30 days only the key steps of a turn stay (TurnStarted, PolicyDecision, TurnCompleted). The rest goes to the file store, and archive_key says where.
CREATE TABLE step_events (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  turn_id           TEXT NOT NULL REFERENCES turns(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL,                     -- TurnStarted | ModelResponse | PolicyDecision | ToolIntent | ToolResult | TurnCompleted
  idempotency_key   TEXT UNIQUE,
  payload_json      TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ok', 'failed')),
  result_json       TEXT,
  archive_key       TEXT,
  untrusted_source  INTEGER NOT NULL DEFAULT 0,        -- 1 = text from a mail or a page. The intent check never sees it
  created_at        INTEGER NOT NULL
);
CREATE INDEX idx_steps_turn ON step_events (turn_id, seq);

CREATE TABLE messages (                                -- what the chat shows. Never shortened
  n                 INTEGER PRIMARY KEY,               -- for the word index
  id                TEXT NOT NULL UNIQUE,
  channel_id        TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  turn_id           TEXT REFERENCES turns(id) ON DELETE SET NULL,
  author_kind       TEXT NOT NULL CHECK (author_kind IN ('person', 'agent', 'guest')),
  author_id         TEXT NOT NULL,
  helper_id         TEXT,                              -- which helper wrote it
  for_user          TEXT,                              -- "Quill, for Lina"
  author_name       TEXT,                              -- a guest has no row anywhere else
  parts_json        TEXT NOT NULL CHECK (json_valid(parts_json)),   -- MessagePart[]: text, cards and files, in order
  plain_text        TEXT NOT NULL DEFAULT '',          -- the words alone, for search. Filled in when the message is complete
  state             TEXT NOT NULL DEFAULT 'complete' CHECK (state IN ('streaming', 'complete', 'stopped', 'failed', 'removed')),
  reply_to          TEXT REFERENCES messages(id) ON DELETE SET NULL,
  task_id           TEXT REFERENCES tasks(id) ON DELETE CASCADE,   -- said on a task's own page. NULL = in the chat itself
  good              INTEGER CHECK (good IN (0, 1)),    -- what the person said of an answer. NULL = nothing
  client_key        TEXT UNIQUE,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);
CREATE INDEX idx_messages_channel ON messages (channel_id, created_at);
CREATE VIRTUAL TABLE messages_fts USING fts5(plain_text, content='messages', content_rowid='n');
CREATE TRIGGER messages_ai AFTER INSERT ON messages BEGIN INSERT INTO messages_fts(rowid, plain_text) VALUES (new.n, new.plain_text); END;
CREATE TRIGGER messages_ad AFTER DELETE ON messages BEGIN INSERT INTO messages_fts(messages_fts, rowid, plain_text) VALUES ('delete', old.n, old.plain_text); END;
CREATE TRIGGER messages_au AFTER UPDATE OF plain_text ON messages BEGIN
  INSERT INTO messages_fts(messages_fts, rowid, plain_text) VALUES ('delete', old.n, old.plain_text);
  INSERT INTO messages_fts(rowid, plain_text) VALUES (new.n, new.plain_text); END;

CREATE TABLE pending_steers (                          -- what the person adds mid-task. It must survive a restart
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  turn_id           TEXT NOT NULL REFERENCES turns(id) ON DELETE CASCADE,
  text              TEXT NOT NULL,
  client_key        TEXT UNIQUE,
  used_at           INTEGER
);
CREATE TABLE ui_events (                               -- the seq that clients follow, for every kind of event
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id        TEXT REFERENCES channels(id) ON DELETE CASCADE,   -- NULL = everyone who may open this actor
  type              TEXT NOT NULL,
  ref_id            TEXT NOT NULL,
  payload_json      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),   -- the whole StoredEvent, so after a break an error still has its code and its time
  created_at        INTEGER NOT NULL
);
-- Everything a device sends with a key is done once. The answer is written together with the change, so after a lost answer the same key
-- gets the same one, and no second card, screen or run. Rows older than 7 days go.
CREATE TABLE done_commands (
  key               TEXT PRIMARY KEY,
  type              TEXT NOT NULL,                     -- 'revise_approval', or the command's id: 'tasks.create'
  input_hash        TEXT NOT NULL,                     -- the same key with other content is refused: KEY_REUSED
  answer_json       TEXT CHECK (answer_json IS NULL OR json_valid(answer_json)),
  undo_json         TEXT CHECK (undo_json IS NULL OR json_valid(undo_json)),      -- for a 'change' command: what puts things back
  undone_at         INTEGER,
  at                INTEGER NOT NULL
);

-- ==== tasks and your yes
CREATE TABLE tasks (
  id                TEXT PRIMARY KEY,
  source_channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('suggested', 'working', 'needs_input', 'ready_for_review', 'resolved', 'failed')),
  helper_id         TEXT,
  started_by_kind   TEXT NOT NULL CHECK (started_by_kind IN ('person', 'watch', 'agent')),
  started_by_id     TEXT,                              -- "only for tasks I started" reads this
  line              TEXT,                              -- "3 quotes, held until Friday"
  waiting_on        TEXT,                              -- someone outside. Set = it stands under "Waiting on someone else"
  waiting_since     INTEGER,
  reconciliation_state TEXT CHECK (reconciliation_state IN ('pending', 'resolved', 'rolled_back')),   -- "It went out" = resolved, "It didn't" = rolled_back. Neither does the act again
  suggestion_json   TEXT CHECK (suggestion_json IS NULL OR json_valid(suggestion_json)),   -- { why, because, from, would }, while it's only an idea
  unclear_json      TEXT CHECK (unclear_json IS NULL OR json_valid(unclear_json)),   -- { turnId, tool, question, lookAt }, so the buttons still work after a reload
  summary           TEXT,
  steps_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(steps_json)),
  notes_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(notes_json)),       -- [{ by, at, text }]
  results_json      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(results_json)),     -- Ref[]
  plan_markdown     TEXT,
  watch_id          TEXT REFERENCES watches(id) ON DELETE SET NULL,     -- it repeats
  due_at            INTEGER,
  cap_usd           REAL,                              -- NULL = the workspace's limit for a task
  spent_usd         REAL NOT NULL DEFAULT 0,           -- a copy for the screen. The ledger in Postgres is right
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  CHECK (reconciliation_state IS NOT 'pending' OR unclear_json IS NOT NULL)
);
CREATE INDEX idx_messages_task ON messages (task_id, created_at) WHERE task_id IS NOT NULL;
CREATE INDEX idx_tasks_open ON tasks (status, updated_at) WHERE status <> 'resolved';
CREATE TABLE task_questions (                          -- what "needs you" is asking
  id                TEXT PRIMARY KEY,
  task_id           TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  question          TEXT NOT NULL,
  options_json      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)),
  recommended       INTEGER,
  answered_by       TEXT,
  answer_json       TEXT,
  created_at        INTEGER NOT NULL,
  answered_at       INTEGER
);
-- One agent asks another. A channel's agent has no connections, so it asks the agent of the person who asked. And a person who was sent something
-- they can't open asks the one who sent it: then the tool is 'files.share'.
CREATE TABLE requests (
  id                TEXT PRIMARY KEY,
  direction         TEXT NOT NULL CHECK (direction IN ('out', 'in')),   -- 'out' in the file of the one that asks, 'in' in the person's. The same id in both
  from_agent_id     TEXT NOT NULL,
  person_id         TEXT NOT NULL,                     -- who gets the card. Only they can say yes
  asker_id          TEXT NOT NULL,                     -- who asked. In a channel mostly the same person, unless they picked someone else
  turn_id           TEXT REFERENCES turns(id) ON DELETE SET NULL,
  tool              TEXT NOT NULL,
  args_json         TEXT NOT NULL CHECK (json_valid(args_json)),
  why               TEXT NOT NULL,
  outcome           TEXT CHECK (outcome IN ('done', 'refused', 'expired', 'failed', 'unclear')),   -- NULL = it waits
  line              TEXT,                              -- the receipt: no address and no content
  created_at        INTEGER NOT NULL,
  answered_at       INTEGER
);
CREATE TABLE approvals (
  id                TEXT PRIMARY KEY,
  asked_by_kind     TEXT NOT NULL CHECK (asked_by_kind IN ('turn', 'person', 'workflow', 'api', 'block', 'agent')),
  asked_by_id       TEXT NOT NULL,
  turn_id           TEXT REFERENCES turns(id) ON DELETE CASCADE,        -- NULL when a button, a workflow or the API asked. The yes then starts a turn that runs only this act
  task_id           TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  request_id        TEXT UNIQUE REFERENCES requests(id) ON DELETE CASCADE,   -- another agent asked. Asked twice, it's one card
  title             TEXT NOT NULL,                     -- "Send this email to 3 people?"
  yes_label         TEXT NOT NULL,                     -- "Send to 3 people"
  tool              TEXT NOT NULL,
  tool_version      TEXT NOT NULL,
  args_json         TEXT NOT NULL CHECK (json_valid(args_json)),
  args_hash         TEXT NOT NULL CHECK (length(args_hash) = 64),       -- argsHash() in packages/protocol, and no other formula
  destination       TEXT NOT NULL,
  account_id        TEXT,                              -- the connection. It's also in the arguments, so the hash covers it
  account           TEXT,                              -- "meera@lantern.example"
  recipients_json   TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(recipients_json)),   -- every one of them: [{ address, as: "to" | "cc" | "bcc" }]
  files_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(files_json)),
  subject           TEXT,
  body              TEXT,                              -- whole, never shortened
  changes_json      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(changes_json)),     -- [{ what, from, to }]
  unusual           TEXT,                              -- "Lina wasn't on the earlier emails."
  holds_private     INTEGER NOT NULL DEFAULT 1,        -- made from private things, and the card says so. 0 only when it's sure
  recommendation    TEXT,                              -- one line
  standing_allowed  INTEGER NOT NULL DEFAULT 0,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'expired', 'invalidated')),
  created_at        INTEGER NOT NULL,
  expires_at        INTEGER NOT NULL,                  -- 7 days at most, and no later than deadline_at
  deadline_at       INTEGER,
  deadline_why      TEXT,                              -- "Until noon, when the price ends"
  decided_by        TEXT,
  decided_at        INTEGER,
  decided_on        TEXT CHECK (decided_on IN ('web', 'phone', 'desktop', 'chat_app')),   -- "You said yes on your phone"
  replaced_by       TEXT REFERENCES approvals(id) ON DELETE SET NULL,   -- Edit makes a new card
  CHECK (asked_by_kind <> 'turn' OR turn_id IS NOT NULL),
  CHECK ((asked_by_kind = 'agent') = (request_id IS NOT NULL)),
  CHECK ((deadline_at IS NULL) = (deadline_why IS NULL)),
  CHECK (expires_at <= created_at + 604800000 AND (deadline_at IS NULL OR expires_at <= deadline_at)),
  CHECK (status NOT IN ('approved', 'denied') OR decided_by IS NOT NULL)
);
CREATE INDEX idx_approvals_waiting ON approvals (expires_at) WHERE status = 'pending';
CREATE TABLE standing_rules (                          -- "Don't ask again". Only for reading and drafting
  id                TEXT PRIMARY KEY,
  tool              TEXT NOT NULL,
  scope             TEXT NOT NULL,                     -- 'read:*' or 'gmail.draft:*'
  created_by        TEXT NOT NULL,
  created_at        INTEGER NOT NULL,
  UNIQUE (tool, scope, created_by)
);

-- ==== files
CREATE TABLE artifacts (
  id                TEXT PRIMARY KEY,
  channel_id        TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,   -- which chat it was made in
  producer_turn_id  TEXT REFERENCES turns(id) ON DELETE SET NULL,       -- NULL for something a person sent in
  made_by           TEXT NOT NULL,                     -- a helper's or a person's name, as Library shows it
  kind              TEXT NOT NULL CHECK (kind IN ('doc', 'sheet', 'slide', 'site', 'whiteboard', 'design', 'design_system', 'dashboard', 'motion', 'code', 'file')),   -- 'file': a picture, a PDF, anything sent in
  title             TEXT NOT NULL,
  mime              TEXT,                              -- worked out from its bytes, not from its name
  bytes             INTEGER NOT NULL DEFAULT 0,
  privacy           TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy IN ('public', 'private_no_train')),
  current_n         INTEGER NOT NULL DEFAULT 1,
  current_hash      TEXT NOT NULL,                     -- If-Match compares with this
  published_url     TEXT,                              -- NULL = not online
  allowed_hosts_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(allowed_hosts_json)),   -- a site: which addresses the person let it talk to
  pinned_at         INTEGER,
  updated_at        INTEGER NOT NULL,
  deleted_at        INTEGER                            -- it can be put back for 30 days
);
CREATE TABLE artifact_versions (
  artifact_id       TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
  n                 INTEGER NOT NULL,                  -- the number is the key and the hash isn't: going back makes a new version with an old one's hash
  content_hash      TEXT NOT NULL,
  restored_from     INTEGER,
  privacy           TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy IN ('public', 'private_no_train')),
  file_key          TEXT NOT NULL,                     -- '<workspaceId>/<sha256>' in the file store
  bytes             INTEGER NOT NULL DEFAULT 0,
  line              TEXT,                              -- what changed, in one line
  author            TEXT NOT NULL,
  created_at        INTEGER NOT NULL,
  PRIMARY KEY (artifact_id, n)
);
CREATE INDEX idx_versions_hash ON artifact_versions (content_hash);     -- a body is deleted only when no version names it any more
CREATE TABLE artifact_comments (                       -- pinned to one part
  id                TEXT PRIMARY KEY,
  artifact_id       TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
  version_n         INTEGER NOT NULL,
  anchor_json       TEXT NOT NULL CHECK (json_valid(anchor_json)),      -- Anchor
  kind              TEXT NOT NULL DEFAULT 'change' CHECK (kind IN ('change', 'comment')),   -- a change is for a helper to do, a comment is for people
  reply_to          TEXT REFERENCES artifact_comments(id) ON DELETE CASCADE,
  author_kind       TEXT NOT NULL CHECK (author_kind IN ('person', 'agent', 'guest')),
  author_id         TEXT NOT NULL,
  helper_id         TEXT,
  for_user          TEXT,
  author_name       TEXT,                              -- a guest, as in messages
  body              TEXT NOT NULL,
  change_json       TEXT CHECK (change_json IS NULL OR json_valid(change_json)),     -- { before, after }: what the helper proposes. Nothing has changed yet
  state             TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'applied', 'dismissed')),
  created_at        INTEGER NOT NULL
);
CREATE TABLE code_changes (                            -- a coding task's branch and pull request, so a red check or a comment finds its task again
  task_id           TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
  repo              TEXT NOT NULL,                     -- 'lantern/website'
  branch            TEXT NOT NULL,
  base_commit       TEXT,
  head_commit       TEXT,
  files_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(files_json)),
  checks_json       TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(checks_json)),      -- what ran and what came out, for exactly head_commit
  pull_number       INTEGER,
  pull_url          TEXT,
  pull_state        TEXT CHECK (pull_state IN ('open', 'merged', 'closed')),
  updated_at        INTEGER NOT NULL,
  UNIQUE (repo, branch),
  UNIQUE (repo, pull_number)
);

-- ==== memory and skills
CREATE TABLE memory_items (
  n                 INTEGER PRIMARY KEY,               -- for the word index
  id                TEXT NOT NULL UNIQUE,
  scope             TEXT NOT NULL CHECK (scope IN ('workspace', 'channel', 'helper')),   -- a channel's agent only ever writes 'channel' or 'helper', so its memory stays there
  helper_id         TEXT,
  topic             TEXT NOT NULL,
  content           TEXT NOT NULL,
  is_guess          INTEGER NOT NULL DEFAULT 1 CHECK (is_guess IN (0, 1)),   -- 0 only when the person said it or finished work showed it
  source_ref        TEXT NOT NULL,                     -- item:// address, or 'you_said_it'
  privacy           TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy IN ('public', 'private_no_train')),
  embedding_blob    BLOB,                              -- filled in only when a search by words finds nothing
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  CHECK ((scope = 'helper') = (helper_id IS NOT NULL)),
  CHECK (source_ref = 'you_said_it' OR source_ref LIKE 'item://%')
);
CREATE VIRTUAL TABLE memory_fts USING fts5(topic, content, content='memory_items', content_rowid='n');
-- Without these three the index stays empty and memory search finds nothing.
CREATE TRIGGER memory_ai AFTER INSERT ON memory_items BEGIN INSERT INTO memory_fts(rowid, topic, content) VALUES (new.n, new.topic, new.content); END;
CREATE TRIGGER memory_ad AFTER DELETE ON memory_items BEGIN INSERT INTO memory_fts(memory_fts, rowid, topic, content) VALUES ('delete', old.n, old.topic, old.content); END;
CREATE TRIGGER memory_au AFTER UPDATE OF topic, content ON memory_items BEGIN
  INSERT INTO memory_fts(memory_fts, rowid, topic, content) VALUES ('delete', old.n, old.topic, old.content);
  INSERT INTO memory_fts(rowid, topic, content) VALUES (new.n, new.topic, new.content); END;
CREATE TABLE skills (                                  -- something the agent learned to do in steps. Only its name and line are in the prompt
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  line              TEXT NOT NULL,
  text              TEXT NOT NULL,                     -- SKILL.md
  origin            TEXT NOT NULL CHECK (origin IN ('me', 'team', 'market')),
  item_id           TEXT,                              -- the catalogue's id, when it came from there
  state             TEXT NOT NULL CHECK (state IN ('offered', 'saved', 'refused')),
  pattern_key       TEXT UNIQUE,                       -- the steps the person did twice. It stays after a no, so the same thing is never offered again
  enabled           INTEGER NOT NULL DEFAULT 1,
  updated_at        INTEGER NOT NULL
);
CREATE UNIQUE INDEX one_skill_name ON skills (name) WHERE state = 'saved';

-- ==== what runs by itself
CREATE TABLE watches (
  id                TEXT PRIMARY KEY,
  kind              TEXT NOT NULL CHECK (kind IN ('morning_brief', 'check_in', 'day_end', 'mail', 'chat', 'calendar', 'code', 'web_page', 'time')),
  title             TEXT NOT NULL,                     -- "Watch hotel prices"
  instruction       TEXT NOT NULL,                     -- what to do, in the person's own words: "Chase unpaid invoices"
  words             TEXT NOT NULL,                     -- "Every hour, under ₹6,000"
  person_id         TEXT NOT NULL,                     -- for whom. It runs with their rights and under their name
  helper_id         TEXT,
  connection_id     TEXT,                              -- which sign-in to offer again when it stops working
  cron              TEXT NOT NULL,
  time_zone         TEXT NOT NULL,
  config_json       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(config_json)),     -- for 'web_page': { url }
  condition_json    TEXT CHECK (condition_json IS NULL OR json_valid(condition_json)),   -- { of, is, value }. Checked by code, and no model is asked when it doesn't hold
  cursor_json       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(cursor_json)),     -- up to where it has read
  daily_model_calls INTEGER NOT NULL DEFAULT 12,       -- how often a model may be asked in a day. An empty check doesn't count, so an hourly watch doesn't stop at noon
  calls_today       INTEGER NOT NULL DEFAULT 0,
  calls_day         TEXT,                              -- which day calls_today is about, in time_zone
  consecutive_failures INTEGER NOT NULL DEFAULT 0,     -- at 5 it turns itself off and asks the person to sign in again
  last_error        TEXT,
  last_error_at     INTEGER,
  enabled           INTEGER NOT NULL DEFAULT 0,
  last_run_at       INTEGER,
  next_run_at       INTEGER,                           -- in the past after a stop: it then runs once, late, and says so
  created_at        INTEGER NOT NULL,
  CHECK (enabled = 0 OR next_run_at IS NOT NULL)
);
CREATE INDEX idx_watches_due ON watches (next_run_at) WHERE enabled = 1;
CREATE TABLE briefs (                                  -- the morning's page, kept so that it can be read again
  day               TEXT NOT NULL,                     -- '2027-01-05', in the person's zone
  person_id         TEXT NOT NULL,
  title             TEXT NOT NULL,
  line              TEXT NOT NULL,
  items_json        TEXT NOT NULL CHECK (json_valid(items_json) AND json_array_length(items_json) <= 5),   -- each with its source, and whether it's done
  late_from         INTEGER,                           -- when it should have come, if it came late
  made_at           INTEGER NOT NULL,
  PRIMARY KEY (person_id, day)
);
CREATE TABLE workflows (                               -- steps that run again and again. Shapes: contracts/protocol/workflow.ts
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  version           INTEGER NOT NULL DEFAULT 1,        -- goes up with each save. Saving on an older one is refused
  owner_id          TEXT NOT NULL,
  trigger_json      TEXT NOT NULL CHECK (json_valid(trigger_json)),
  first_step        TEXT NOT NULL,
  steps_json        TEXT NOT NULL CHECK (json_valid(steps_json)),
  enabled           INTEGER NOT NULL DEFAULT 0,
  cap_usd           REAL NOT NULL,                     -- for one run
  next_run_at       INTEGER,                           -- only when its trigger is a time
  updated_at        INTEGER NOT NULL
);
CREATE TABLE workflow_runs (                           -- "Ran 14 times, last on Friday" is a count of these
  id                TEXT PRIMARY KEY,
  workflow_id       TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  version           INTEGER NOT NULL,
  first_step        TEXT NOT NULL,                     -- a copy of the steps, so a change in the middle of a run doesn't touch that run
  steps_json        TEXT NOT NULL CHECK (json_valid(steps_json)),
  state             TEXT NOT NULL CHECK (state IN ('working', 'needs_you', 'done', 'failed', 'stopped')),
  trial             INTEGER NOT NULL DEFAULT 0 CHECK (trial IN (0, 1)),   -- "Try it once"
  started_by        TEXT NOT NULL CHECK (started_by IN ('time', 'event', 'press')),
  start_key         TEXT UNIQUE,                       -- the time or the event that started it. After a crash the same one doesn't start it again
  task_id           TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  spent_usd         REAL NOT NULL DEFAULT 0,
  started_at        INTEGER NOT NULL,
  ended_at          INTEGER
);
CREATE INDEX idx_workflow_runs ON workflow_runs (workflow_id, started_at DESC);
CREATE TABLE workflow_steps (                          -- what each step of a run did
  run_id            TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
  step_id           TEXT NOT NULL,
  item              INTEGER NOT NULL DEFAULT 0,        -- which one of a list. 0 when there's just one
  state             TEXT NOT NULL CHECK (state IN ('waiting', 'working', 'needs_you', 'done', 'skipped', 'failed', 'unclear')),
  output_json       TEXT CHECK (output_json IS NULL OR json_valid(output_json)),
  would_do          TEXT,                              -- in a trial: what it would have done
  approval_id       TEXT REFERENCES approvals(id) ON DELETE SET NULL,
  wake_at           INTEGER,                           -- a 'wait' step
  started_at        INTEGER,
  ended_at          INTEGER,
  PRIMARY KEY (run_id, step_id, item)                  -- the key of the act too, so a restart never does a step twice
);

-- ==== helpers at work, and their computers
CREATE TABLE helper_runs (                             -- one live window on Today. The helper itself is a row in Postgres
  id                TEXT PRIMARY KEY,
  helper_id         TEXT NOT NULL,
  task_id           TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  job               TEXT NOT NULL,                     -- what it was asked to do
  results           TEXT NOT NULL DEFAULT '',          -- what it should bring back
  state             TEXT NOT NULL CHECK (state IN ('queued', 'working', 'needs_you', 'paused', 'done', 'failed', 'stopped')),
  line              TEXT NOT NULL DEFAULT '',          -- "Reading portfolio 4 of 9"
  steps_done        INTEGER NOT NULL DEFAULT 0,
  steps_total       INTEGER NOT NULL DEFAULT 0,
  view_kind         TEXT NOT NULL DEFAULT 'steps' CHECK (view_kind IN ('steps', 'browser', 'code', 'sheet', 'doc', 'chart')),
  view_ref          TEXT,                              -- item:// address
  hand_id           TEXT,                              -- the computer or browser it works on
  spent_usd         REAL NOT NULL DEFAULT 0,
  cap_usd           REAL NOT NULL,
  started_at        INTEGER,
  ended_at          INTEGER
);
CREATE INDEX idx_runs_live ON helper_runs (state) WHERE state IN ('queued', 'working', 'needs_you', 'paused');

-- Only what's needed to call a computer. Postgres `compute_hands` is the truth about it.
CREATE TABLE compute_handles (
  hand_id           TEXT PRIMARY KEY,                  -- the same id as in compute_hands. An agent can have many: one for each run, and the kept one
  run_id            TEXT REFERENCES helper_runs(id) ON DELETE SET NULL,
  kept              INTEGER NOT NULL DEFAULT 0 CHECK (kept IN (0, 1)),   -- 1 = the person's own lasting computer
  kind              TEXT NOT NULL CHECK (kind IN ('sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t2', 'browser_t3', 'companion_local')),
  provider          TEXT NOT NULL,                     -- 'zeish' | 'quick' | 'companion' | 'extension' | 'browser_use' | 'kernel' | 'steel'
  external_id       TEXT,                              -- NULL while it starts
  lease_epoch       INTEGER NOT NULL DEFAULT 1,        -- a call with an old number is refused
  state             TEXT NOT NULL CHECK (state IN ('starting', 'running', 'stopped', 'destroyed')),
  last_used_at      INTEGER NOT NULL,
  CHECK (state IN ('starting', 'destroyed') OR external_id IS NOT NULL)
);
CREATE UNIQUE INDEX one_hand_for_a_run ON compute_handles (run_id, kind) WHERE run_id IS NOT NULL AND state <> 'destroyed';
CREATE UNIQUE INDEX one_kept_computer ON compute_handles (kept) WHERE kept = 1 AND state <> 'destroyed';

CREATE TABLE takeovers (                               -- who holds a computer or a browser now. It must survive a restart
  id                TEXT PRIMARY KEY,
  hand_id           TEXT NOT NULL REFERENCES compute_handles(hand_id) ON DELETE CASCADE,
  turn_id           TEXT REFERENCES turns(id) ON DELETE SET NULL,       -- NULL when the person pressed "Take control" and nobody had asked
  reason            TEXT NOT NULL CHECK (reason IN ('captcha', '2fa', 'login', 'payment', 'user_asked')),
  state             TEXT NOT NULL DEFAULT 'asked' CHECK (state IN ('asked', 'active', 'released', 'expired')),
  held_by           TEXT,
  asked_at          INTEGER NOT NULL,
  taken_at          INTEGER,
  expires_at        INTEGER NOT NULL,                  -- 30 minutes after it was taken, at most
  note              TEXT,                              -- what the person wrote for the helper when they handed back
  changed_json      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(changed_json)),    -- which files changed meanwhile. Never what was typed
  CHECK (state <> 'active' OR (held_by IS NOT NULL AND taken_at IS NOT NULL)),
  CHECK (taken_at IS NULL OR expires_at <= taken_at + 1800000)
);
-- Until "Hand back" the helper is blind, also after the 30 minutes: 'expired' still counts here, and the task asks who goes on.
CREATE UNIQUE INDEX one_has_control ON takeovers (hand_id) WHERE state <> 'released';
CREATE TABLE computer_frames (                         -- the time line: one small picture for each step, for 7 days
  hand_id           TEXT NOT NULL REFERENCES compute_handles(hand_id) ON DELETE CASCADE,
  at                INTEGER NOT NULL,
  step              INTEGER NOT NULL,
  file_key          TEXT,                              -- NULL for the time a person had control
  line              TEXT NOT NULL,                     -- "Fixed line 24", or "You had control"
  PRIMARY KEY (hand_id, step)
);
CREATE INDEX idx_frames_age ON computer_frames (at);
CREATE TRIGGER no_picture_under_control BEFORE INSERT ON computer_frames
  WHEN new.file_key IS NOT NULL AND EXISTS (SELECT 1 FROM takeovers t WHERE t.hand_id = new.hand_id AND t.state <> 'released')
  BEGIN SELECT RAISE(ABORT, 'a person has control: no picture is kept'); END;

-- ==== live screens
CREATE TABLE live_screens (                            -- a screen made for a moment. It holds the queries, never their answers
  id                TEXT PRIMARY KEY,
  person_id         TEXT NOT NULL,
  route             TEXT UNIQUE,                       -- set when it's kept as a page: /l/unanswered-vendors
  why               TEXT NOT NULL CHECK (why IN ('opened', 'asked', 'changed', 'event_soon', 'arriving', 'something_broke', 'ready', 'day_over')),
  catalog           TEXT NOT NULL,                     -- 'parts@1', so an old one can be brought up to date
  body_json         TEXT NOT NULL CHECK (json_valid(body_json)),
  picks_json        TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(picks_json)),      -- what the person picked and ticked: { partId: { itemId: option or true } }
  made_by           TEXT NOT NULL CHECK (made_by IN ('rules', 'model')),
  privacy           TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy IN ('public', 'private_no_train')),
  kept              INTEGER NOT NULL DEFAULT 0,
  previous_id       TEXT REFERENCES live_screens(id) ON DELETE SET NULL,   -- what Undo goes back to
  last_change       TEXT,                              -- "Only what's urgent", beside that Undo
  spent_usd         REAL NOT NULL DEFAULT 0,
  made_at           INTEGER NOT NULL,
  CHECK ((kept = 1) = (route IS NOT NULL))
);
CREATE INDEX idx_screens_person ON live_screens (person_id, made_at DESC);
CREATE TABLE screen_habits (                           -- "Always get me ready for calls". Only from the person's own press or words
  id                TEXT PRIMARY KEY,
  person_id         TEXT NOT NULL,
  why               TEXT NOT NULL,
  rule              TEXT NOT NULL CHECK (rule IN ('always', 'never', 'only_when_asked')),
  about_ref         TEXT,                              -- one person, one kind of event, or nothing for all
  text              TEXT NOT NULL,                     -- as Settings shows it
  said_at           INTEGER NOT NULL
);

CREATE TABLE schema_version (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);   -- one row. Each actor brings itself up to date when it wakes
INSERT INTO schema_version VALUES (1, 1);
