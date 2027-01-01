-- Wiglaf, global Postgres. One file, in the order it runs. Postgres 18 (uuidv7).
--
-- Three things hold in the whole file:
-- * Every column named enc_something starts with one byte that says which master key locked it. So a key can be changed
--   while both are in use, and a job finds the rows that still wait.
-- * Every column that says how private something is starts at private_no_train. A forgotten value closes the door.
-- * A row that names a person lets go of them when they delete their account: it goes too when it was theirs alone,
--   and it stays without the name when it belongs to the workspace.

-- ==== people and workspaces
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  email             TEXT UNIQUE NOT NULL CHECK (email = lower(email)),  -- one address, one person, however it was typed
  display_name      TEXT NOT NULL,
  email_verified    BOOLEAN NOT NULL DEFAULT false,
  image_url         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE workspaces (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  slug              TEXT UNIQUE NOT NULL,
  name              TEXT NOT NULL,
  type              TEXT NOT NULL CHECK (type IN ('personal', 'team')),   -- inviting a second person turns personal into team
  plan              TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'team', 'company')),
  time_zone         TEXT NOT NULL DEFAULT 'UTC' CHECK (now() AT TIME ZONE time_zone IS NOT NULL),  -- when a day and a month begin for its limits. A wrong name is refused here
  instructions      TEXT NOT NULL DEFAULT '',        -- part 3 of every prompt
  -- The limits. packages/billing/plans.json has the numbers of each plan, and a person may set lower ones.
  -- Money has no start value here, so nobody begins with a sum that nobody chose.
  month_cap_usd     NUMERIC(12,6) NOT NULL CHECK (month_cap_usd >= 0),
  day_cap_usd       NUMERIC(12,6) NOT NULL CHECK (day_cap_usd >= 0),
  task_cap_usd      NUMERIC(12,6) NOT NULL CHECK (task_cap_usd >= 0),
  -- What the plan holds. It begins with the Free plan, and NULL means no limit. The first three are for each person, the other two for everyone together.
  monthly_private_messages INTEGER DEFAULT 300,            -- the ones we pay for
  monthly_computer_ms BIGINT DEFAULT 7200000,              -- 2 hours
  monthly_browser_ms BIGINT DEFAULT 1800000,               -- 30 minutes
  storage_bytes     BIGINT DEFAULT 1073741824,             -- 1 GB, files and saved computers together
  made_apps         INTEGER DEFAULT 3,               -- how many may be online at once
  -- The workspace's own stop for a month, for everyone together. An owner or an admin sets it. NULL = only what the plan says.
  computer_stop_ms  BIGINT CHECK (computer_stop_ms >= 0),
  browser_stop_ms   BIGINT CHECK (browser_stop_ms >= 0),
  egress_allowlist  TEXT[] NOT NULL DEFAULT '{}',    -- hosts a sandbox may reach (the sandbox router reads this)
  members_may_add_tools BOOLEAN NOT NULL DEFAULT false,    -- the "If allowed" in the table of rights
  leaver_chats      TEXT NOT NULL DEFAULT 'keep' CHECK (leaver_chats IN ('keep', 'delete')),  -- what becomes of a leaver's private chats. Kept ones stay closed
  live_screens      BOOLEAN NOT NULL DEFAULT true,   -- false: plain Today for everyone here
  stopped_at        TIMESTAMPTZ,                     -- the staff desk stopped it: reading and export work, nothing runs or sends
  stop_reason       TEXT,
  created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((stopped_at IS NULL) = (stop_reason IS NULL))
);
-- Two browser tabs can finish the same sign-up. The second one runs into this and uses what the first one made.
CREATE UNIQUE INDEX one_personal_workspace ON workspaces (created_by) WHERE type = 'personal';

CREATE TABLE memberships (
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role              TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'guest')),
  month_cap_usd     NUMERIC(12,6) CHECK (month_cap_usd >= 0),   -- NULL = only the workspace's limit
  joined_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at      TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX idx_memberships_user ON memberships (user_id);

CREATE TABLE agreements (                              -- who said yes to which version of our own papers
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document          TEXT NOT NULL CHECK (document IN ('terms', 'privacy')),
  version           TEXT NOT NULL,                     -- a new one asks once
  at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, document, version)
);
CREATE TABLE invitations (                             -- how a second person gets into a workspace
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email             TEXT NOT NULL CHECK (email = lower(email)),
  role              TEXT NOT NULL CHECK (role IN ('admin', 'member', 'guest')),
  agent_id          UUID,                              -- a guest is invited to one channel
  token_hash        BYTEA NOT NULL UNIQUE,
  invited_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at        TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days',
  accepted_at       TIMESTAMPTZ,
  CHECK (role <> 'guest' OR agent_id IS NOT NULL)
);
-- "Send again" changes the row that waits. Two that wait would be two working links.
CREATE UNIQUE INDEX one_waiting_invitation ON invitations (workspace_id, email, agent_id) NULLS NOT DISTINCT WHERE accepted_at IS NULL;

-- ==== agents: a person's own, or a channel's
-- One row for each, and it's also what the left bar lists. A channel is one thing with a switch: only me, or people I add.
-- It has one id for everything: its agent is the actor ['agent', ws, id], and once it's shared its room is ['room', ws, id].
-- So who may see the channel, its agent, its files and its tasks is answered in one place, here.
CREATE TABLE agents (
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id        TEXT NOT NULL,                     -- ProductConfig.id
  owner_kind        TEXT NOT NULL CHECK (owner_kind IN ('person', 'channel')),   -- a channel's agent has no connections of its own
  owner_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,        -- always a person: whose agent it is, or who looks after the channel
  visibility        TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'members', 'workspace')),
  title             TEXT NOT NULL,
  purpose           TEXT NOT NULL DEFAULT '',          -- what a channel is for. Its instructions are in its own agent
  speaks            TEXT NOT NULL DEFAULT 'mentioned' CHECK (speaks IN ('mentioned', 'when_useful')),   -- in a shared channel
  guests            BOOLEAN NOT NULL DEFAULT false,    -- "Guests from outside". Off: no guest is invited here, and one who is in sees nothing
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at       TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, id),
  CHECK (owner_kind = 'channel' OR visibility = 'private'),  -- nobody else ever reads a person's own chat
  CHECK (NOT guests OR visibility <> 'private')
);
CREATE UNIQUE INDEX one_agent_each ON agents (workspace_id, owner_id, product_id) WHERE owner_kind = 'person';  -- one lasting chat for each person
CREATE TABLE agent_members (                           -- the people in a channel
  workspace_id      UUID NOT NULL,
  agent_id          UUID NOT NULL,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (workspace_id, agent_id, user_id),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX idx_agent_members_user ON agent_members (workspace_id, user_id);
ALTER TABLE invitations ADD FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE;

CREATE TABLE helpers (                                 -- Scout, Fixer, Ledger, Quill, Desk, and the ones people make
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id     UUID REFERENCES users(id) ON DELETE CASCADE,   -- NULL = everyone in the workspace. It goes with its person, or it would turn into everyone's
  name              TEXT NOT NULL,
  trade             TEXT NOT NULL CHECK (trade IN ('main', 'web', 'code', 'numbers', 'writing', 'people')),   -- gives the color and the sign
  job               TEXT NOT NULL,                     -- one sentence, shown on its card
  short             TEXT NOT NULL,                     -- "Reads the web", on the phone and in channels
  instructions      TEXT NOT NULL DEFAULT '',
  tools             TEXT[] NOT NULL DEFAULT '{}',      -- commands it may find. The policy gate still decides each call
  model_class       TEXT NOT NULL DEFAULT 'frontier' CHECK (model_class IN ('frontier', 'triage', 'vision')),
  model_order       TEXT[] NOT NULL DEFAULT '{}' CHECK (model_order <@ ARRAY['house', 'free', 'computer']),   -- which source it tries first. Empty: as the person set for all
  run_cap_usd       NUMERIC(12,6) NOT NULL DEFAULT 2,
  paused            BOOLEAN NOT NULL DEFAULT false,
  archived_at       TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, id)
);
CREATE TABLE channel_helpers (                         -- helpers let into a channel. They see that channel and its files, never anyone's mail
  workspace_id      UUID NOT NULL,
  agent_id          UUID NOT NULL,
  helper_id         UUID NOT NULL,
  added_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (workspace_id, agent_id, helper_id),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, helper_id) REFERENCES helpers(workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE user_settings (                           -- one person's choices in one workspace
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language          TEXT NOT NULL DEFAULT 'en' CHECK (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),   -- from the browser at sign-up. The list is LANGUAGES in ids.ts, so a new one needs no migration
  time_zone         TEXT NOT NULL DEFAULT 'UTC' CHECK (now() AT TIME ZONE time_zone IS NOT NULL),   -- from the browser at sign-up
  brief_time        TIME DEFAULT '07:30',              -- NULL = off
  brief_days        SMALLINT[] NOT NULL DEFAULT '{1,2,3,4,5}',
  day_end_time      TIME,                              -- "The day's end", NULL = off
  day_end_days      SMALLINT[] NOT NULL DEFAULT '{1,2,3,4,5}',
  check_ins         TEXT NOT NULL DEFAULT 'off' CHECK (check_ins IN ('off', 'twice', 'two_hours')),
  quiet_from        TIME DEFAULT '22:00',
  quiet_until       TIME DEFAULT '07:30',
  notify_via        TEXT[] NOT NULL DEFAULT '{web_push,phone}' CHECK (notify_via <@ ARRAY['web_push', 'phone', 'email']),
  notify_ready      TEXT NOT NULL DEFAULT 'mine' CHECK (notify_ready IN ('mine', 'all', 'off')),    -- mine: only tasks I started
  suggest_tasks     BOOLEAN NOT NULL DEFAULT true,
  theme             TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  live_screens      BOOLEAN NOT NULL DEFAULT true,     -- false: always the plain Today
  pinned_blocks     TEXT[] NOT NULL DEFAULT '{}',      -- what this person keeps in their left bar, in order
  model_sources     TEXT[] NOT NULL DEFAULT '{house}' CHECK (model_sources <@ ARRAY['house', 'free', 'computer']),  -- which are on. The free pool begins off
  models_off        TEXT[] NOT NULL DEFAULT '{}',      -- single models this person doesn't want
  memory_on         BOOLEAN NOT NULL DEFAULT true,     -- false: nothing new is remembered
  habits_on         BOOLEAN NOT NULL DEFAULT true,
  help_improve      BOOLEAN NOT NULL DEFAULT false,    -- "Help make Wiglaf better": a rating goes to our desk together with the one answer it's on
  share_place       BOOLEAN,                           -- NULL = never asked. Only minutes leave the phone, never the place
  schedules_paused_at TIMESTAMPTZ,                     -- "Pause everything scheduled"
  PRIMARY KEY (workspace_id, user_id)
);

-- ==== other apps, keys and tools
CREATE TABLE mcp_servers (                             -- outside tools, from the catalogue or "Add from a web address"
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id                UUID NOT NULL DEFAULT uuidv7(),
  name              TEXT NOT NULL,
  url               TEXT NOT NULL CHECK (url LIKE 'https://%'),   -- checked and dialed by net-guard
  auth              TEXT NOT NULL CHECK (auth IN ('none', 'oauth', 'key')),
  tools_hash        TEXT,                              -- what its tools said about themselves when a person looked. A changed one asks again
  from_item         TEXT,                              -- the plugin that brought it, so taking the plugin back finds it
  added_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  added_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at       TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, url)
);
-- The only place where a sign-in to another app is kept and refreshed. A refresh locks the row with FOR UPDATE, so two
-- at once give one. The token is used after that transaction, never inside it.
CREATE TABLE vault_connections (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visibility        TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'workspace')),
  provider          TEXT NOT NULL,                     -- 'gmail' | 'slack' | 'gcal' | 'gdrive' | 'github' | 'mcp'
  mcp_server_id     UUID,                              -- only when provider = 'mcp'
  account_label     TEXT NOT NULL,                     -- "meera@lantern.example", on the card and in the list
  external_account_id TEXT NOT NULL,                   -- the other app's own id for it, which stays when the address changes
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'signed_out', 'off')),
  status_since      TIMESTAMPTZ NOT NULL DEFAULT now(),-- "Signed out on Monday". Also the notice's key, so it's said once
  last_used_at      TIMESTAMPTZ,
  limits_json       JSONB NOT NULL DEFAULT '{}',       -- what the person left in: a folder, three calendars, one repo
  privacy_tier      TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy_tier IN ('public', 'private_no_train')),
  allow_public_free BOOLEAN NOT NULL DEFAULT false,    -- the switch "Let free models read it"
  enc_access_token  BYTEA NOT NULL,                    -- AES-256-GCM
  enc_refresh_token BYTEA,
  token_expires_at  TIMESTAMPTZ,
  scopes            TEXT[] NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (workspace_id, owner_user_id, provider, mcp_server_id, external_account_id),   -- two Gmail accounts are two rows, the same one twice is not
  FOREIGN KEY (workspace_id, mcp_server_id) REFERENCES mcp_servers(workspace_id, id) ON DELETE CASCADE,
  CHECK ((provider = 'mcp') = (mcp_server_id IS NOT NULL))
);
CREATE TABLE connection_helpers (                      -- "Who can use it". Without a row here a helper doesn't know the connection is there
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  connection_id     UUID NOT NULL REFERENCES vault_connections(id) ON DELETE CASCADE,
  helper_id         UUID,                              -- NULL = the main agent itself
  may               TEXT NOT NULL DEFAULT 'read' CHECK (may IN ('read', 'ask')),   -- 'ask': it may also send and change, each time with a yes
  UNIQUE NULLS NOT DISTINCT (workspace_id, connection_id, helper_id),
  FOREIGN KEY (workspace_id, helper_id) REFERENCES helpers(workspace_id, id) ON DELETE CASCADE
);
CREATE TABLE user_byo_keys (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shared            BOOLEAN NOT NULL DEFAULT false,    -- false: only its owner's work runs on it
  provider          TEXT NOT NULL,                     -- 'openrouter_pkce' | 'openai' | 'anthropic' | 'custom_vllm'
  base_url          TEXT,                              -- checked and dialed by net-guard
  enc_api_key       BYTEA NOT NULL,
  is_no_train       BOOLEAN NOT NULL DEFAULT false,
  verified_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE api_keys (                                -- for people's scripts, and an agent's own keys
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  principal_type    TEXT NOT NULL CHECK (principal_type IN ('person', 'agent')),
  principal_id      UUID NOT NULL,
  name              TEXT NOT NULL,
  key_hash          BYTEA NOT NULL UNIQUE,
  last_four         TEXT NOT NULL,                     -- to tell two keys apart in the list. The key itself is shown once
  scopes            TEXT[] NOT NULL,
  created_by        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,   -- a key nobody answers for must not go on working
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at        TIMESTAMPTZ,
  last_used_at      TIMESTAMPTZ,
  revoked_at        TIMESTAMPTZ
);

-- The catalogue. An item is what people see, a version is what was scanned and what gets installed.
CREATE TABLE marketplace_items (
  id                TEXT PRIMARY KEY,                  -- 'acme/sales-ops-pack'
  kind              TEXT NOT NULL CHECK (kind IN ('skill', 'plugin', 'mcp_connector', 'agent_template', 'artifact_template')),
  name              TEXT NOT NULL,
  line              TEXT NOT NULL,                     -- one sentence, in the author's words
  author_user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  latest_version    TEXT,                              -- NULL until one is through
  install_count     INTEGER NOT NULL DEFAULT 0,
  visibility        TEXT NOT NULL DEFAULT 'org_only' CHECK (visibility IN ('public', 'org_only')),
  owner_workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,   -- whose it is. delete_workspace() first lets go of public ones, since others use them
  trust             TEXT NOT NULL DEFAULT 'unverified' CHECK (trust IN ('verified', 'community', 'unverified')),
  revoked_at        TIMESTAMPTZ,                       -- taken back: off everywhere within a minute
  CONSTRAINT org_item_has_owner CHECK (visibility <> 'org_only' OR owner_workspace_id IS NOT NULL)
);
CREATE TABLE marketplace_versions (
  item_id           TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  version           TEXT NOT NULL,
  r2_bundle_key     TEXT NOT NULL,
  bundle_sha256     TEXT NOT NULL,
  permissions       TEXT[] NOT NULL DEFAULT '{}',
  network           TEXT[] NOT NULL DEFAULT '{}',      -- every address it may talk to
  signer            TEXT,                              -- whose key signed it
  scan_status       TEXT NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'passed', 'flagged', 'blocked')),
  report            JSONB NOT NULL DEFAULT '{}',
  read_by           TEXT,                              -- the person at our desk who read it
  read_at           TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (item_id, version)
);
CREATE TABLE plugin_installs (
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  person_id         UUID REFERENCES users(id) ON DELETE CASCADE,   -- only for this person. NULL = for everyone
  item_id           TEXT NOT NULL,
  version           TEXT NOT NULL,                     -- pinned
  bundle_sha256     TEXT NOT NULL,
  source            TEXT NOT NULL CHECK (source IN ('catalog', 'custom_url')),
  -- What the person said yes to. An update with a new permission, a new address or another signer asks again.
  granted_permissions TEXT[] NOT NULL,
  network           TEXT[] NOT NULL DEFAULT '{}',
  signer            TEXT,
  approved_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  approval_id       TEXT NOT NULL,
  installed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at       TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, id),
  UNIQUE NULLS NOT DISTINCT (workspace_id, item_id, person_id)
);
CREATE TABLE workspace_blocks (                        -- which blocks are on, for whom
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  block_id          TEXT NOT NULL,
  version           TEXT NOT NULL,
  enabled           BOOLEAN NOT NULL DEFAULT true,     -- off hides its screens and tools. The data stays
  settings_json     JSONB NOT NULL DEFAULT '{}',
  changed_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, block_id)
);

-- ==== files, lists and what's on the web. The content stays where it is
CREATE TABLE bases (                                   -- one Rivet actor ['base', workspace_id, id] each
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  template_id       TEXT,
  owner_user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  visibility        TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'members', 'workspace')),
  privacy           TEXT NOT NULL DEFAULT 'private_no_train' CHECK (privacy IN ('public', 'private_no_train')),   -- reading it makes a turn at least this private
  PRIMARY KEY (workspace_id, id),
  CHECK (visibility <> 'private' OR owner_user_id IS NOT NULL)
);
CREATE TABLE base_access (                             -- people and agents let in by name
  workspace_id      UUID NOT NULL,
  base_id           UUID NOT NULL,
  subject_type      TEXT NOT NULL CHECK (subject_type IN ('person', 'agent')),
  subject_id        UUID NOT NULL,
  role              TEXT NOT NULL CHECK (role IN ('read', 'propose', 'write', 'manage')),
  PRIMARY KEY (workspace_id, base_id, subject_type, subject_id),
  FOREIGN KEY (workspace_id, base_id) REFERENCES bases(workspace_id, id) ON DELETE CASCADE
);
CREATE TABLE library_items (                           -- the list behind Library and search. Drawn without waking an agent
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  ref               TEXT NOT NULL CHECK (ref LIKE 'item://%'),
  block_id          TEXT NOT NULL,
  item_type         TEXT NOT NULL,
  title             TEXT NOT NULL,
  line              TEXT,                              -- "12 slides", "64 people signed up"
  made_by           TEXT,                              -- the name under it: "Quill"
  helper_id         UUID,                              -- NULL = a person made it
  thumb_key         TEXT,                              -- a small picture, in the file store
  live_url          TEXT,                              -- set while it's on the web
  bytes             BIGINT NOT NULL DEFAULT 0,         -- all its versions together, so storage is one sum
  body_text         TEXT CHECK (octet_length(body_text) <= 400000),   -- what search reads. The writer cuts longer ones
  agent_id          UUID,                              -- who may see it follows the agent, or the base
  base_id           UUID,
  updated_at        TIMESTAMPTZ NOT NULL,
  deleted_at        TIMESTAMPTZ,
  words             TSVECTOR GENERATED ALWAYS AS       -- 'simple' cuts at spaces and nothing more, so Hindi and names work too
                    (setweight(to_tsvector('simple', title), 'A') || setweight(to_tsvector('simple', COALESCE(body_text, '')), 'B')) STORED,
  PRIMARY KEY (workspace_id, ref),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, base_id) REFERENCES bases(workspace_id, id) ON DELETE CASCADE,
  CHECK ((agent_id IS NULL) <> (base_id IS NULL))
);
CREATE INDEX idx_library_recent ON library_items (workspace_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_library_words ON library_items USING GIN (words) WHERE deleted_at IS NULL;   -- find_library() uses it
CREATE TABLE item_links (                              -- this offer belongs to that customer. A link gives nobody access
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  from_ref          TEXT NOT NULL,
  to_ref            TEXT NOT NULL,
  relation          TEXT NOT NULL,                     -- 'made_from' is what "Where this came from" shows
  note              TEXT,                              -- "Three quotes, Dec 28 to 30"
  PRIMARY KEY (workspace_id, from_ref, to_ref, relation)
);
CREATE TABLE item_shares (                             -- a file shown to more people than its chat or base lets in
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  ref               TEXT NOT NULL,
  with_kind         TEXT NOT NULL CHECK (with_kind IN ('person', 'channel', 'workspace', 'link')),   -- 'channel' is also what puts a file into a channel
  with_id           UUID,                              -- the person, or the channel
  token_hash        BYTEA UNIQUE,                      -- 'link': anyone who has the address
  may               TEXT NOT NULL DEFAULT 'see' CHECK (may IN ('see', 'comment', 'change')),
  shared_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  approval_id       TEXT,                              -- the yes behind it, when it needed one
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id),
  UNIQUE NULLS NOT DISTINCT (workspace_id, ref, with_kind, with_id),
  FOREIGN KEY (workspace_id, ref) REFERENCES library_items(workspace_id, ref) ON DELETE CASCADE,
  CHECK ((with_kind IN ('person', 'channel')) = (with_id IS NOT NULL)),
  CHECK ((with_kind = 'link') = (token_hash IS NOT NULL))
);
CREATE TABLE published_sites (
  slug              TEXT PRIMARY KEY,                  -- <slug>.<sites domain>. Someone else may use it once it's free
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  agent_id          UUID NOT NULL,
  artifact_id       TEXT NOT NULL,                     -- its data is the actor ['appdb', workspace_id, artifact_id], so a reused name never opens the last owner's data
  version           INTEGER NOT NULL,                  -- which version of the file is online
  version_hash      TEXT NOT NULL,
  r2_manifest_key   TEXT NOT NULL,
  visibility        TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'workspace', 'private')),
  approved_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at       TIMESTAMPTZ NOT NULL,
  approval_id       TEXT NOT NULL,
  published_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  custom_domain     TEXT,                              -- works once the DNS line was found
  domain_verified_at TIMESTAMPTZ,
  taken_down_at     TIMESTAMPTZ                        -- by our desk, after a report. The maker can't undo it
);
CREATE UNIQUE INDEX one_site_for_each_domain ON published_sites (custom_domain) WHERE domain_verified_at IS NOT NULL;   -- naming a domain that isn't yours blocks nobody
CREATE TABLE reports (                                 -- "Report this answer", a page or a tool, "Write to us", and ratings. Our desk reads them
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  kind              TEXT NOT NULL CHECK (kind IN ('answer', 'site', 'tool', 'help', 'rating')),   -- 'rating' only while user_settings.help_improve is on
  workspace_id      UUID REFERENCES workspaces(id) ON DELETE CASCADE,   -- NULL: a stranger who saw a made app
  person_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  about             TEXT NOT NULL,                     -- a message, a site's name, a tool's id, or the screen they were on
  body              TEXT NOT NULL DEFAULT '',          -- holds the answer's own text only when they ticked that, and for a rating
  good              BOOLEAN,                           -- only for a rating
  trace_id          TEXT,                              -- only when they ticked that
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at         TIMESTAMPTZ,
  CHECK ((kind = 'rating') = (good IS NOT NULL))
);

-- ==== computers and browsers
CREATE TABLE compute_hands (                           -- one row, one machine. Written before the machine starts
  hand_id           UUID PRIMARY KEY DEFAULT uuidv7(), -- also the key given to the provider: the same one twice gives the same machine
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t2', 'browser_t3', 'companion_local')),
  provider          TEXT NOT NULL,                     -- 'zeish' | 'quick' | 'companion' | 'extension' | 'browser_use' | 'kernel' | 'steel'
  name              TEXT NOT NULL DEFAULT '',          -- "Fix the sign-up form", or "Meera's computer"
  person_id         UUID REFERENCES users(id) ON DELETE SET NULL,   -- for whom it runs. NULL after they're gone, so the sweep still finds the machine
  agent_id          UUID,                              -- whose people may look. No foreign key: the machine must be stopped before its row goes
  helper_id         UUID,                              -- who works on it, and on what. The list of computers is drawn from this row alone
  task_id           TEXT,
  run_id            TEXT,                              -- the helper run it was made for
  kept              BOOLEAN NOT NULL DEFAULT false,    -- the member's one lasting computer. Its disk goes only when they empty it
  device_id         UUID,                              -- only for the person's own computer
  external_id       TEXT,                              -- NULL while state = 'starting'
  volume_id         TEXT,
  image             TEXT,                              -- which version of our image it started from
  started_from      TEXT,                              -- the snapshot: a saved copy, or a repo's ready disk. NULL for an empty one
  cores             SMALLINT,
  memory_bytes      BIGINT,
  disk_bytes        BIGINT,
  profile_r2_key    TEXT,                              -- the browser's locked profile, so sign-ins last. Never on a work computer
  lease_owner_actor TEXT,                              -- who drives it now
  lease_epoch       BIGINT NOT NULL DEFAULT 1,         -- goes up with each new driver. A call with an old number is refused
  lease_expires_at  TIMESTAMPTZ,
  -- While takeover_id is set, the helper gets no picture, text, file or key. It's set from the moment the helper asks, and only "Hand back"
  -- clears it, not the clock. It stands here, and not only in the worker's memory, so that a restart stays blind and others can read who has control.
  takeover_id       TEXT,
  controlled_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  control_ends_at   TIMESTAMPTZ,                       -- at most 30 minutes after it began
  state             TEXT NOT NULL CHECK (state IN ('starting', 'running', 'stopped', 'destroyed')),
  paused            BOOLEAN NOT NULL DEFAULT false,    -- the work on it waits. It isn't a state of the machine
  started_at        TIMESTAMPTZ,
  disk_until        TIMESTAMPTZ,                       -- a task's disk goes 7 days after the task
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_by      UUID,                              -- a helper or a person
  CHECK (controlled_by IS NULL OR (takeover_id IS NOT NULL AND control_ends_at IS NOT NULL)),
  CHECK (state IN ('starting', 'destroyed') OR external_id IS NOT NULL),
  CHECK (NOT kept OR kind = 'sandbox_t2'),
  CHECK ((kind = 'companion_local') = (device_id IS NOT NULL))
);
CREATE UNIQUE INDEX one_kept_computer ON compute_hands (workspace_id, person_id) WHERE kept AND state <> 'destroyed';   -- two starts at the same moment make one
CREATE UNIQUE INDEX one_hand_for_a_run ON compute_hands (workspace_id, run_id, kind) WHERE run_id IS NOT NULL AND state <> 'destroyed';
CREATE INDEX idx_hands_live ON compute_hands (last_used_at) WHERE state IN ('starting', 'running');
CREATE TABLE computer_copies (                         -- "Save a copy", and the ready disk of each repo
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  person_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  name              TEXT NOT NULL,
  repo              TEXT,                              -- 'lantern/website': each coding task in it starts from this disk. NULL for a copy that a person saved
  made_from         TEXT,                              -- a repo's: which commit and setup it was made from, so a changed one is made again
  snapshot_id       TEXT NOT NULL,
  bytes             BIGINT NOT NULL DEFAULT 0,         -- counts as storage
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, repo)
);
CREATE TABLE repo_setups (                             -- how the ready disk of a repo is made
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  repo              TEXT NOT NULL,                     -- 'lantern/website'
  commands          TEXT[] NOT NULL DEFAULT '{}',
  size              TEXT NOT NULL DEFAULT 'small' CHECK (size IN ('small', 'large')),
  enc_values        BYTEA,                             -- test values that a person marked as fine to have in the computer. Never a key
  changed_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, repo)
);
CREATE TABLE devices (                                 -- phones, the person's own computers, the extension
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('phone', 'browser', 'companion', 'extension')),
  platform          TEXT CHECK (platform IN ('ios', 'android', 'mac', 'windows', 'linux')),
  name              TEXT NOT NULL,
  public_key        BYTEA,                             -- companion: Ed25519
  token_hash        BYTEA,                             -- extension: SHA-256, never the token
  extension_id      TEXT,
  enc_push_token    BYTEA,                             -- phone, or a browser's web push subscription
  allowed_json      JSONB NOT NULL DEFAULT '{"folders": [], "models": false, "screen": false, "apps": [], "messages": false}',   -- companion: what its person opened to Wiglaf. Nothing at first
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at      TIMESTAMPTZ,
  revoked_at        TIMESTAMPTZ
);

-- ==== messages from outside
-- Two kinds of binding. A house bot has one address for all customers, so the team, chat or number inside the message
-- names the workspace (external_id). A customer's own bot has a secret address of its own (url_token_hash).
CREATE TABLE channel_bindings (
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  agent_id          UUID,                              -- where it's read. NULL: each linked person's own agent, as in a Slack team
  provider          TEXT NOT NULL CHECK (provider IN ('telegram', 'whatsapp', 'slack', 'discord', 'email', 'imessage', 'voice')),
  external_id       TEXT,                              -- Slack team, Discord server, WhatsApp number, Telegram chat, mail address
  url_token_hash    BYTEA UNIQUE,
  enc_credentials   BYTEA,                             -- only a customer's own bot has any
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'signed_out', 'off')),
  created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE,
  CHECK (external_id IS NOT NULL OR url_token_hash IS NOT NULL),
  CHECK ((url_token_hash IS NULL) = (enc_credentials IS NULL))
);
-- One team belongs to one customer. A row is made only after a one-time code came from inside that team, so nobody can take one that isn't theirs.
CREATE UNIQUE INDEX one_customer_for_each_chat ON channel_bindings (provider, external_id) WHERE external_id IS NOT NULL AND status <> 'off';
-- The workspace is part of both keys below. With only the binding's id, one customer could write a row against
-- another customer's binding, and that one's real message would count as seen already.
CREATE TABLE channel_identities (                      -- an account in another app that someone proved is theirs
  workspace_id      UUID NOT NULL,
  binding_id        UUID NOT NULL,
  external_user_id  TEXT NOT NULL,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verified_at       TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (workspace_id, binding_id, external_user_id),
  FOREIGN KEY (workspace_id, binding_id) REFERENCES channel_bindings(workspace_id, id) ON DELETE CASCADE
);
CREATE TABLE inbound_messages (                        -- a provider's retry counts once. Rows older than 7 days go each night
  workspace_id      UUID NOT NULL,
  binding_id        UUID NOT NULL,
  external_message_id TEXT NOT NULL,
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, binding_id, external_message_id),
  FOREIGN KEY (workspace_id, binding_id) REFERENCES channel_bindings(workspace_id, id) ON DELETE CASCADE
);
CREATE TABLE one_time_codes (                          -- each works once, for 10 minutes: linking a chat app, pairing a computer, coming back from another app's sign-in
  code_hash         BYTEA PRIMARY KEY,
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,   -- who started it
  for_what          TEXT NOT NULL,                     -- 'link:telegram', 'pair:companion', 'oauth:gmail'
  agent_id          UUID,                              -- linking: the channel it was started in
  detail_json       JSONB NOT NULL DEFAULT '{}',       -- oauth: which server, which connection again, where to go back to
  enc_secret        BYTEA,                             -- oauth: the PKCE verifier
  expires_at        TIMESTAMPTZ NOT NULL DEFAULT now() + interval '10 minutes',
  used_at           TIMESTAMPTZ,
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE
);
CREATE TABLE notifications (                           -- one line for each push, so a retry never rings twice
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason            TEXT NOT NULL CHECK (reason IN ('needs_you', 'unclear', 'ready', 'signed_out', 'urgent')),
  ref               TEXT NOT NULL,                     -- item:// address
  dedupe_key        TEXT NOT NULL,
  send_after        TIMESTAMPTZ NOT NULL DEFAULT now(),-- later than now while quiet hours last
  sent_at           TIMESTAMPTZ,
  handled_at        TIMESTAMPTZ,                       -- done on one device: it goes away on the others, and isn't sent if it still waited
  UNIQUE (workspace_id, user_id, dedupe_key)
);
CREATE INDEX idx_notifications_due ON notifications (send_after) WHERE sent_at IS NULL AND handled_at IS NULL;

-- ==== money and limits. Only the functions further down write these four tables
CREATE TABLE workspace_budgets (                       -- one row for each person and day. A month is the sum of its days, so the two can't differ
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  day               DATE NOT NULL,                     -- the day the money was held, in the workspace's time zone
  person_id         UUID NOT NULL,                     -- who asked. No foreign key: a month's total must not fall when someone deletes their account
  spent_usd         NUMERIC(12,6) NOT NULL DEFAULT 0 CHECK (spent_usd >= 0),
  held_usd          NUMERIC(12,6) NOT NULL DEFAULT 0 CHECK (held_usd >= 0),
  PRIMARY KEY (workspace_id, day, person_id)
);
CREATE INDEX idx_budgets_day ON workspace_budgets (day);                         -- free_spent_today()
CREATE TABLE workspace_counters (                      -- what's counted and not priced
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  month             DATE NOT NULL,                     -- storage and made apps don't begin again each month, so they stand at 1970-01-01
  person_id         UUID NOT NULL,                     -- those two belong to everyone, so they stand under 0000...
  kind              TEXT NOT NULL CHECK (kind IN ('private_messages', 'computer_ms', 'browser_ms', 'storage_bytes', 'made_apps')),
  used              BIGINT NOT NULL DEFAULT 0 CHECK (used >= 0),
  PRIMARY KEY (workspace_id, month, person_id, kind)
);
CREATE TABLE budget_reservations (                     -- money that's held while paid work runs
  reservation_id    UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  person_id         UUID NOT NULL,
  day               DATE NOT NULL,                     -- it's freed and settled on this day, also when that was last month
  job_id            TEXT NOT NULL,                     -- 'turn:<id>' or 'run:<id>'
  task_id           TEXT,
  reserved_usd      NUMERIC(12,6) NOT NULL CHECK (reserved_usd >= 0),
  settled_usd       NUMERIC(12,6),
  status            TEXT NOT NULL CHECK (status IN ('held', 'settled', 'released')),
  expires_at        TIMESTAMPTZ NOT NULL DEFAULT now() + interval '15 minutes'   -- a crash frees the money by itself. Longer work calls extend_budget()
);
CREATE INDEX idx_holds ON budget_reservations (workspace_id, expires_at) WHERE status = 'held';
CREATE TABLE usage_ledger (                            -- what was used, one line for each use. Every cost on a screen is a sum of these
  id                BIGSERIAL PRIMARY KEY,
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  person_id         UUID REFERENCES users(id) ON DELETE SET NULL,   -- who asked
  day               DATE NOT NULL,                     -- the same day as the hold's, so the ledger and the limits always add up alike
  agent_id          UUID NOT NULL,
  helper_id         UUID,                              -- NULL = the main agent itself
  task_id           TEXT,
  run_id            TEXT,
  turn_id           TEXT,
  hand_id           UUID,                              -- what one computer has cost
  kind              TEXT NOT NULL CHECK (kind IN ('llm', 'sandbox_t1', 'sandbox_t2', 'sandbox_t3', 'browser_t1', 'browser_t2', 'browser_t3', 'voice')),
  provider          TEXT NOT NULL,
  model             TEXT,
  units             NUMERIC NOT NULL,                  -- tokens, or milliseconds of a machine
  cost_usd          NUMERIC(12,6) NOT NULL DEFAULT 0,
  paid_by           TEXT NOT NULL DEFAULT 'house' CHECK (paid_by IN ('person', 'team', 'house')),   -- on a person's or the team's own key the cost shows, and no limit counts it
  reservation_id    UUID,
  dedupe_key        TEXT NOT NULL,                     -- made from the step. After a crash the same use can't be written twice
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, dedupe_key),
  CHECK (kind NOT IN ('llm', 'voice') OR model IS NOT NULL)
);
CREATE INDEX idx_usage_day ON usage_ledger (workspace_id, day);
CREATE INDEX idx_usage_task ON usage_ledger (workspace_id, task_id) WHERE task_id IS NOT NULL;
CREATE INDEX idx_usage_person ON usage_ledger (person_id);
CREATE TABLE subscriptions (                           -- which plan a workspace pays for. Card details never reach us
  workspace_id      UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  provider          TEXT NOT NULL,
  external_id       TEXT NOT NULL UNIQUE,
  status            TEXT NOT NULL CHECK (status IN ('trialing', 'active', 'past_due', 'canceled')),
  seats             INTEGER NOT NULL DEFAULT 1,
  trial_ends_at     TIMESTAMPTZ,
  renews_at         TIMESTAMPTZ
);

-- ==== the log, retries and deleting
CREATE TABLE audit_log (                               -- append only, one hash chain for each workspace
  workspace_id      UUID NOT NULL REFERENCES workspaces(id),   -- no cascade, on purpose: a plain delete of a workspace stops here. delete_workspace() is the way
  seq               BIGINT NOT NULL,
  at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_type        TEXT NOT NULL CHECK (actor_type IN ('person', 'agent', 'system')),
  actor_id          TEXT NOT NULL,
  on_behalf_of      UUID,
  action            TEXT NOT NULL,
  target            TEXT,
  approval_id       TEXT,
  detail_json       JSONB NOT NULL DEFAULT '{}',       -- secrets are removed first
  prev_hash         BYTEA NOT NULL,
  this_hash         BYTEA NOT NULL,
  PRIMARY KEY (workspace_id, seq)
);
CREATE TABLE idempotency_keys (                        -- kept 24 hours. A nightly job deletes older rows
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key               TEXT NOT NULL,
  request_hash      BYTEA NOT NULL,                    -- same key, other body: 422 KEY_REUSED
  status            SMALLINT,                          -- NULL while the first request still runs
  response_json     JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id, key)
);
CREATE TABLE deletion_jobs (                           -- "delete everything" of a workspace, or of a person's account
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID,                              -- no foreign keys: this row outlives what it deletes
  person_id         UUID,
  asked_by          UUID NOT NULL,
  asked_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- In this order. The lists in Postgres say which sites, machines and actors there are, so they go after those.
  parts_done        TEXT[] NOT NULL DEFAULT '{}' CHECK (parts_done <@ ARRAY['sites', 'computers', 'actors', 'files', 'search', 'postgres', 'backups']),
  proof_json        JSONB NOT NULL DEFAULT '{}',       -- for each part: when it was done, how many things, and what was looked at afterwards
  finished_at       TIMESTAMPTZ,
  CHECK (num_nonnulls(workspace_id, person_id) = 1)
);

-- ==== sign-in (Better Auth 1.7.32 maps onto these). Only app_auth may touch them
CREATE TABLE auth_sessions (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token             TEXT NOT NULL UNIQUE,
  expires_at        TIMESTAMPTZ NOT NULL,
  ip_address        TEXT,
  user_agent        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE auth_accounts (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id        TEXT NOT NULL,
  provider_id       TEXT NOT NULL,
  access_token      TEXT,                              -- sign-in only. Mail and calendar sign-ins live in vault_connections
  refresh_token     TEXT,
  id_token          TEXT,
  access_token_expires_at TIMESTAMPTZ,
  refresh_token_expires_at TIMESTAMPTZ,
  scope             TEXT,
  password          TEXT CHECK (password IS NULL),     -- Better Auth wants the column. There are no passwords
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider_id, account_id)
);
CREATE TABLE auth_passkeys (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              TEXT,
  public_key        TEXT NOT NULL,
  credential_id     TEXT NOT NULL UNIQUE,
  counter           INTEGER NOT NULL,
  device_type       TEXT NOT NULL,
  backed_up         BOOLEAN NOT NULL,
  transports        TEXT,
  aaguid            TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE auth_verifications (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  identifier        TEXT NOT NULL,
  value             TEXT NOT NULL,
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==== who may see what
-- The migrations make the tables as app_owner. The program signs in as app_web, which has no rights of its own and takes one
-- of these roles for one transaction (SET LOCAL ROLE). Forgetting to take one gives an error and never a row:
--   GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE;
-- app_rw       all ordinary work, through withWorkspace()
-- app_auth     people and their sign-ins, through withSignIn()
-- app_catalog  the catalogue and the reports, for the scanner and our own desk
-- app_lookup   owns the functions below that have to look past the row rule. Nobody can sign in as it or take it
DO $$ DECLARE r TEXT; BEGIN
  FOREACH r IN ARRAY ARRAY['app_rw', 'app_auth', 'app_catalog'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %I NOLOGIN NOBYPASSRLS', r); END IF;
  END LOOP;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_lookup') THEN CREATE ROLE app_lookup NOLOGIN BYPASSRLS; END IF;
END $$;

CREATE FUNCTION app_ws()   RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.workspace_id', true), '')::uuid $$;
CREATE FUNCTION app_user_id() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

-- Before a workspace is chosen a person sees their own memberships, and so their own workspaces. Once one is chosen they see
-- only that one, so nothing of another workspace of theirs turns up in it.
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_or_ws ON memberships USING (workspace_id = app_ws() OR (app_ws() IS NULL AND user_id = app_user_id())) WITH CHECK (workspace_id = app_ws());
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY mine ON workspaces USING (id = app_ws() OR (app_ws() IS NULL AND id IN (SELECT m.workspace_id FROM memberships m))) WITH CHECK (id = app_ws());
ALTER TABLE users ENABLE ROW LEVEL SECURITY;            -- yourself, and the people you share the chosen workspace with
CREATE POLICY people_here ON users TO app_rw USING (id = app_user_id() OR id IN (SELECT m.user_id FROM memberships m)) WITH CHECK (id = app_user_id());
CREATE POLICY sign_in ON users TO app_auth USING (true) WITH CHECK (true);
ALTER TABLE agreements ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON agreements TO app_rw USING (user_id = app_user_id());
CREATE POLICY sign_in ON agreements TO app_auth USING (true) WITH CHECK (true);
ALTER TABLE deletion_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ws_or_own ON deletion_jobs USING (workspace_id = app_ws() OR person_id = app_user_id());

-- Closes every table with a workspace_id that has no rule yet, and forces the rule on all, so that even the owner of the
-- tables obeys it. Each later migration calls it at its end, so a new table can't be forgotten.
CREATE FUNCTION close_tables() RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE t REGCLASS; BEGIN
  FOR t IN SELECT c.oid FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' AND NOT a.attisdropped
           WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid) LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY ws_isolation ON %s USING (workspace_id = app_ws())', t);
  END LOOP;
  FOR t IN SELECT c.oid FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND c.relrowsecurity AND NOT c.relforcerowsecurity LOOP
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION close_tables() FROM PUBLIC;

-- The catalogue: your own workspace's items, and public ones that passed the scanner and were read by a person.
ALTER TABLE marketplace_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY catalog_read ON marketplace_items FOR SELECT TO app_rw USING (owner_workspace_id = app_ws() OR (visibility = 'public' AND latest_version IS NOT NULL));
CREATE POLICY catalog_desk ON marketplace_items TO app_catalog USING (true) WITH CHECK (true);
ALTER TABLE marketplace_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY catalog_read ON marketplace_versions FOR SELECT TO app_rw USING (EXISTS (SELECT FROM marketplace_items i WHERE i.id = item_id
  AND (i.owner_workspace_id = app_ws() OR (i.visibility = 'public' AND scan_status = 'passed' AND read_at IS NOT NULL))));
CREATE POLICY catalog_desk ON marketplace_versions TO app_catalog USING (true) WITH CHECK (true);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;          -- written by anyone, read by the one who wrote it and by our desk
CREATE POLICY written ON reports TO app_rw USING (workspace_id = app_ws()) WITH CHECK (workspace_id IS NULL OR workspace_id = app_ws());
CREATE POLICY desk ON reports TO app_catalog USING (true) WITH CHECK (true);

SELECT close_tables();

-- Who may see which agent and which base, once, for the rules below and for search. They look past the row rule and name the workspace
-- and the person themselves. Used as "id IN (SELECT visible_agents())", which Postgres works out one time for a whole query.
CREATE FUNCTION app_is_guest() RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT COALESCE((SELECT m.role = 'guest' FROM memberships m WHERE m.workspace_id = app_ws() AND m.user_id = app_user_id()), true) $$;
CREATE FUNCTION visible_agents() RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.id FROM agents a WHERE a.workspace_id = app_ws() AND (a.owner_id = app_user_id() OR (a.visibility = 'workspace' AND NOT (SELECT app_is_guest()))
    OR (a.visibility <> 'private' AND (a.guests OR NOT (SELECT app_is_guest())) AND a.id IN (SELECT m.agent_id FROM agent_members m WHERE m.workspace_id = app_ws() AND m.user_id = app_user_id()))) $$;
CREATE FUNCTION visible_bases() RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.id FROM bases b WHERE b.workspace_id = app_ws() AND (b.owner_user_id = app_user_id() OR (b.visibility = 'workspace' AND NOT (SELECT app_is_guest()))
    OR (b.visibility <> 'private' AND b.id IN (SELECT x.base_id FROM base_access x WHERE x.workspace_id = app_ws() AND x.subject_type = 'person' AND x.subject_id = app_user_id()))) $$;
CREATE FUNCTION shared_with_me() RETURNS SETOF TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.ref FROM item_shares s WHERE s.workspace_id = app_ws() AND ((s.with_kind = 'person' AND s.with_id = app_user_id())
    OR (s.with_kind = 'channel' AND s.with_id IN (SELECT visible_agents())) OR (s.with_kind = 'workspace' AND NOT (SELECT app_is_guest()))) $$;

-- Inside a workspace, what's one person's own stays theirs. These rules come on top of the one above: a row must pass both.
-- With no person set they show nothing, so a job takes each person in turn.
CREATE POLICY own ON vault_connections AS RESTRICTIVE USING (owner_user_id = app_user_id() OR visibility = 'workspace');
CREATE POLICY own ON user_byo_keys AS RESTRICTIVE USING (user_id = app_user_id() OR shared);
CREATE POLICY own ON user_settings AS RESTRICTIVE USING (user_id = app_user_id());
CREATE POLICY own ON devices AS RESTRICTIVE USING (user_id = app_user_id());
CREATE POLICY own ON notifications AS RESTRICTIVE USING (user_id = app_user_id()) WITH CHECK (true);       -- anyone's work may write one for someone else
CREATE POLICY own ON one_time_codes AS RESTRICTIVE USING (user_id = app_user_id());
CREATE POLICY own ON idempotency_keys AS RESTRICTIVE USING (user_id = app_user_id());
CREATE POLICY own ON helpers AS RESTRICTIVE USING (owner_user_id IS NULL OR owner_user_id = app_user_id());
CREATE POLICY own ON reports AS RESTRICTIVE TO app_rw USING (person_id = app_user_id()) WITH CHECK (person_id IS NOT DISTINCT FROM app_user_id());
CREATE POLICY seen ON agents AS RESTRICTIVE USING (owner_id = app_user_id() OR id IN (SELECT visible_agents())) WITH CHECK (true);       -- the first half is for a row that's only just being made
CREATE POLICY seen ON bases AS RESTRICTIVE USING (owner_user_id = app_user_id() OR id IN (SELECT visible_bases())) WITH CHECK (true);
-- A title alone can tell too much ("Offer for Anu, second try"), so the list follows the chat or the base it came from.
CREATE POLICY seen ON library_items AS RESTRICTIVE USING (agent_id IN (SELECT visible_agents()) OR base_id IN (SELECT visible_bases()) OR ref IN (SELECT shared_with_me())) WITH CHECK (true);
-- A channel's people may look at its computers. A kept one is its member's alone.
CREATE POLICY seen ON compute_hands AS RESTRICTIVE USING (person_id = app_user_id() OR (NOT kept AND agent_id IN (SELECT visible_agents()))) WITH CHECK (true);
CREATE POLICY own ON computer_copies AS RESTRICTIVE USING (repo IS NOT NULL OR person_id = app_user_id());
CREATE POLICY own ON plugin_installs AS RESTRICTIVE USING (person_id IS NULL OR person_id = app_user_id());
CREATE POLICY own ON connection_helpers AS RESTRICTIVE USING (connection_id IN (SELECT c.id FROM vault_connections c));   -- follows the connection's own rule

GRANT USAGE ON SCHEMA public TO app_rw, app_auth, app_catalog, app_lookup;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO app_rw;
REVOKE INSERT, UPDATE, DELETE ON audit_log FROM app_rw;                          -- only append_audit() writes it
REVOKE INSERT, UPDATE, DELETE ON workspace_budgets, workspace_counters, budget_reservations, usage_ledger FROM app_rw;   -- only the money functions do
REVOKE INSERT, UPDATE, DELETE ON marketplace_items, marketplace_versions FROM app_rw;
REVOKE DELETE ON workspaces, memberships FROM app_rw;                            -- delete_workspace() and remove_member() do what has to come with it
REVOKE UPDATE, DELETE ON agreements FROM app_rw;
REVOKE ALL ON auth_sessions, auth_accounts, auth_passkeys, auth_verifications, users FROM app_rw;
GRANT SELECT, UPDATE (display_name, image_url, updated_at) ON users TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth_sessions, auth_accounts, auth_passkeys, auth_verifications TO app_auth;
GRANT SELECT, INSERT, UPDATE ON users TO app_auth;                               -- an account goes only through delete_person()
GRANT SELECT, INSERT ON agreements TO app_auth;
GRANT SELECT, INSERT, UPDATE ON marketplace_items, marketplace_versions TO app_catalog;
GRANT SELECT, UPDATE ON reports TO app_catalog;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_lookup;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO app_lookup;
REVOKE ALL ON auth_sessions, auth_accounts, auth_passkeys, auth_verifications FROM app_lookup;
REVOKE UPDATE ON audit_log FROM app_lookup;                                      -- a line can be added, or go with all of them. Never changed

-- ==== functions that look past the row rule
-- All are SECURITY DEFINER and end up owned by app_lookup. Each names the workspace itself, since no rule does it for them.

-- A message, a paired device, an API key, an invitation and a visitor of a made app arrive BEFORE a workspace is known, so the
-- row rule would hide the row that says which one it is. These answer that one question and nothing more.
CREATE FUNCTION resolve_webhook(h BYTEA) RETURNS TABLE (binding_id UUID, workspace_id UUID, agent_id UUID, provider TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT b.id, b.workspace_id, b.agent_id, b.provider FROM channel_bindings b WHERE b.url_token_hash = h AND b.status <> 'off' $$;
CREATE FUNCTION resolve_channel(p_provider TEXT, p_external_id TEXT) RETURNS TABLE (binding_id UUID, workspace_id UUID, agent_id UUID)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT b.id, b.workspace_id, b.agent_id FROM channel_bindings b WHERE b.provider = p_provider AND b.external_id = p_external_id AND b.status <> 'off' $$;
CREATE FUNCTION use_code(h BYTEA, p_for TEXT) RETURNS TABLE (workspace_id UUID, user_id UUID, agent_id UUID, detail_json JSONB, enc_secret BYTEA)   -- works once
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS
  $$ UPDATE one_time_codes c SET used_at = now() WHERE c.code_hash = h AND c.for_what = p_for AND c.used_at IS NULL AND c.expires_at > now()
     RETURNING c.workspace_id, c.user_id, c.agent_id, c.detail_json, c.enc_secret $$;
CREATE FUNCTION resolve_device(h BYTEA) RETURNS TABLE (device_id UUID, workspace_id UUID, user_id UUID, kind TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT d.id, d.workspace_id, d.user_id, d.kind FROM devices d
     WHERE (d.token_hash = h OR sha256(d.public_key) = h) AND d.revoked_at IS NULL $$;
CREATE FUNCTION resolve_api_key(h BYTEA) RETURNS TABLE (key_id UUID, workspace_id UUID, principal_type TEXT, principal_id UUID, scopes TEXT[])
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT k.id, k.workspace_id, k.principal_type, k.principal_id, k.scopes FROM api_keys k
     WHERE k.key_hash = h AND k.revoked_at IS NULL AND (k.expires_at IS NULL OR k.expires_at > now()) $$;
CREATE FUNCTION resolve_invitation(h BYTEA) RETURNS TABLE (invitation_id UUID, workspace_id UUID, email TEXT, role TEXT, agent_id UUID, workspace_name TEXT, invited_by TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT i.id, i.workspace_id, i.email, i.role, i.agent_id, w.name, u.display_name
     FROM invitations i JOIN workspaces w ON w.id = i.workspace_id LEFT JOIN users u ON u.id = i.invited_by
     WHERE i.token_hash = h AND i.accepted_at IS NULL AND i.expires_at > now() $$;
CREATE FUNCTION resolve_site(p_slug TEXT, p_domain TEXT DEFAULT NULL) RETURNS TABLE (workspace_id UUID, agent_id UUID, artifact_id TEXT, version INTEGER, version_hash TEXT, r2_manifest_key TEXT, visibility TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT s.workspace_id, s.agent_id, s.artifact_id, s.version, s.version_hash, s.r2_manifest_key, s.visibility FROM published_sites s JOIN workspaces w ON w.id = s.workspace_id
     WHERE (s.slug = p_slug OR (s.custom_domain = p_domain AND s.domain_verified_at IS NOT NULL)) AND s.taken_down_at IS NULL AND w.stopped_at IS NULL $$;
CREATE FUNCTION resolve_share(h BYTEA) RETURNS TABLE (workspace_id UUID, ref TEXT, may TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT s.workspace_id, s.ref, s.may FROM item_shares s JOIN library_items l USING (workspace_id, ref) WHERE s.token_hash = h AND l.deleted_at IS NULL $$;

-- Search. A plain query can't use the word index: under a row rule Postgres looks at who may see a row first, and reads them all
-- (100,000 files took half a second). So this one asks the same three functions as the rule on library_items, by itself.
-- The last word may be half typed. Titles come before texts, and newer before older.
CREATE FUNCTION find_library(p_words TEXT, p_n INTEGER DEFAULT 20, p_skip INTEGER DEFAULT 0)
  RETURNS TABLE (ref TEXT, title TEXT, line TEXT, block_id TEXT, item_type TEXT, updated_at TIMESTAMPTZ, snippet TEXT)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public SET plan_cache_mode = force_custom_plan AS $$
DECLARE ask TSQUERY := plainto_tsquery('simple', p_words);
BEGIN
  IF numnode(ask) = 0 THEN RETURN; END IF;
  ask := (ask::text || ':*')::tsquery;
  RETURN QUERY WITH hit AS (
    SELECT l.* FROM library_items l WHERE l.words @@ ask AND l.workspace_id = app_ws() AND l.deleted_at IS NULL
      AND (l.agent_id IN (SELECT visible_agents()) OR l.base_id IN (SELECT visible_bases()) OR l.ref IN (SELECT shared_with_me()))
    ORDER BY l.updated_at DESC LIMIT 500),
  best AS (SELECT h.*, to_tsvector('simple', h.title) @@ ask AS in_title FROM hit h ORDER BY in_title DESC, h.updated_at DESC LIMIT LEAST(p_n, 100) OFFSET p_skip)
  SELECT b.ref, b.title, b.line, b.block_id, b.item_type, b.updated_at, ts_headline('simple', left(b.body_text, 20000), ask, 'MaxWords=18, MinWords=6, StartSel="", StopSel=""') FROM best b ORDER BY b.in_title DESC, b.updated_at DESC;
END $$;

-- Jobs that go through all customers get only what they need to enter one workspace, as one person, and do the rest there.
CREATE FUNCTION next_workspaces(p_after UUID, p_n INTEGER) RETURNS SETOF UUID   -- nightly clean-up, 100 at a time
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT w.id FROM workspaces w WHERE p_after IS NULL OR w.id > p_after ORDER BY w.id LIMIT p_n $$;
CREATE FUNCTION due_notifications(p_n INTEGER) RETURNS TABLE (notification_id UUID, workspace_id UUID, user_id UUID)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT n.id, n.workspace_id, n.user_id FROM notifications n WHERE n.sent_at IS NULL AND n.handled_at IS NULL AND n.send_after <= now() ORDER BY n.send_after LIMIT p_n $$;
CREATE FUNCTION sweep_hands() RETURNS TABLE (hand_id UUID, workspace_id UUID, person_id UUID, provider TEXT, external_id TEXT, state TEXT, last_used_at TIMESTAMPTZ, disk_until TIMESTAMPTZ)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS   -- compared with SandboxDriver.machines(), to find a machine without a row
  $$ SELECT c.hand_id, c.workspace_id, c.person_id, c.provider, c.external_id, c.state, c.last_used_at, c.disk_until FROM compute_hands c WHERE c.state <> 'destroyed' $$;
CREATE FUNCTION open_deletions() RETURNS SETOF deletion_jobs
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT * FROM deletion_jobs WHERE finished_at IS NULL ORDER BY asked_at $$;

-- One writer for the log, so two writes at once can't share a number or a previous hash.
CREATE FUNCTION audit_hash(l audit_log) RETURNS BYTEA LANGUAGE sql STABLE SET search_path = public AS   -- as a JSON list, so an empty field keeps its place: "target X, no approval" isn't "no target, approval X"
  $$ SELECT sha256(l.prev_hash || convert_to(jsonb_build_array(l.workspace_id, l.seq, extract(epoch FROM l.at), l.actor_type, l.actor_id, l.on_behalf_of, l.action, l.target, l.approval_id, l.detail_json)::text, 'UTF8')) $$;
CREATE FUNCTION append_audit(p_actor_type TEXT, p_actor_id TEXT, p_on_behalf UUID, p_action TEXT, p_target TEXT, p_approval TEXT, p_detail JSONB)
  RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ws UUID := app_ws(); last audit_log; l audit_log;
BEGIN
  IF ws IS NULL THEN RAISE EXCEPTION 'app.workspace_id is not set'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('audit:' || ws::text, 0));
  SELECT * INTO last FROM audit_log WHERE workspace_id = ws ORDER BY seq DESC LIMIT 1;
  l := ROW(ws, COALESCE(last.seq, 0) + 1, clock_timestamp(), p_actor_type, p_actor_id, p_on_behalf, p_action, p_target, p_approval, p_detail, COALESCE(last.this_hash, '\x00'), '\x');
  l.this_hash := audit_hash(l);
  INSERT INTO audit_log SELECT l.*;
  RETURN l.seq;
END $$;
-- Checks the chain from the oldest line left. What's left of a log whose end was cut off still links up, so the check also takes
-- the last line that was written down elsewhere: each day's number and hash go to the file store, where the database can't reach.
-- No row means all is well.
CREATE FUNCTION check_audit(p_kept_seq BIGINT DEFAULT NULL, p_kept_hash BYTEA DEFAULT NULL) RETURNS TABLE (bad_seq BIGINT, what TEXT)
  LANGUAGE sql STABLE SET search_path = public AS $$
  WITH l AS (SELECT a.seq, a.prev_hash, a.this_hash, audit_hash(a) AS fresh, lag(a.seq) OVER w AS before_seq, lag(a.this_hash) OVER w AS before_hash
             FROM audit_log a WHERE a.workspace_id = app_ws() WINDOW w AS (ORDER BY a.seq))
  SELECT seq, 'changed' FROM l WHERE this_hash <> fresh
  UNION ALL SELECT seq, 'a line before it is missing' FROM l WHERE before_seq IS NOT NULL AND (before_seq <> seq - 1 OR before_hash <> prev_hash)
  UNION ALL SELECT p_kept_seq, 'the end is cut off or written again' WHERE p_kept_seq IS NOT NULL AND NOT EXISTS (SELECT FROM l WHERE seq = p_kept_seq AND this_hash = p_kept_hash)
  ORDER BY 1 $$;

-- ==== money and limits
-- Each function first locks the workspace's own row, and only then looks. So 24 helpers at once wait for each other for a moment, and
-- no order of two locks can go wrong. FOR NO KEY UPDATE, so that ordinary work in the workspace isn't held up.
-- One hold covers one model call, or at most 10 minutes of a machine. Longer work holds again or extends before it runs out.
CREATE FUNCTION lock_limits() RETURNS workspaces LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w workspaces;
BEGIN
  SELECT * INTO w FROM workspaces WHERE id = app_ws() FOR NO KEY UPDATE;
  IF w.id IS NULL THEN RAISE EXCEPTION 'app.workspace_id is not set'; END IF;
  RETURN w;
END $$;

-- Frees some holds. Each goes back to its own day and person, never to today: a hold of last month that ran out must not touch this month's sum.
CREATE FUNCTION free_holds(p_ids UUID[]) RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH gone AS (UPDATE budget_reservations SET status = 'released' WHERE workspace_id = app_ws() AND status = 'held' AND reservation_id = ANY (p_ids) RETURNING *)
  UPDATE workspace_budgets b SET held_usd = b.held_usd - g.usd FROM (SELECT day, person_id, sum(reserved_usd) AS usd FROM gone GROUP BY 1, 2) g
  WHERE b.workspace_id = app_ws() AND b.day = g.day AND b.person_id = g.person_id $$;

-- Holds money before paid work, under the name of app.user_id. Gives back the hold, or the first limit that's full:
-- 'workspace_stopped', 'task', 'person', 'day' or 'month'.
CREATE FUNCTION reserve_budget(p_job TEXT, p_usd NUMERIC, p_task TEXT DEFAULT NULL, p_task_cap NUMERIC DEFAULT NULL)
  RETURNS TABLE (reservation_id UUID, stopped_by TEXT) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w workspaces := lock_limits(); who UUID := app_user_id(); today DATE; month_usd NUMERIC; day_usd NUMERIC; person_usd NUMERIC; person_cap NUMERIC; task_usd NUMERIC;
BEGIN
  IF who IS NULL THEN RAISE EXCEPTION 'app.user_id is not set: every cost has a name'; END IF;
  IF w.stopped_at IS NOT NULL THEN RETURN QUERY SELECT NULL::uuid, 'workspace_stopped'; RETURN; END IF;
  today := (now() AT TIME ZONE w.time_zone)::date;
  PERFORM free_holds(ARRAY(SELECT r.reservation_id FROM budget_reservations r WHERE r.workspace_id = w.id AND r.status = 'held' AND r.expires_at < now()));
  SELECT COALESCE(sum(b.spent_usd + b.held_usd), 0), COALESCE(sum(b.spent_usd + b.held_usd) FILTER (WHERE b.day = today), 0), COALESCE(sum(b.spent_usd + b.held_usd) FILTER (WHERE b.person_id = who), 0)
    INTO month_usd, day_usd, person_usd FROM workspace_budgets b WHERE b.workspace_id = w.id AND b.day >= date_trunc('month', today)::date;
  SELECT x.month_cap_usd INTO person_cap FROM memberships x WHERE x.workspace_id = w.id AND x.user_id = who;
  SELECT COALESCE((SELECT sum(l.cost_usd) FROM usage_ledger l WHERE l.workspace_id = w.id AND l.task_id = p_task AND l.paid_by = 'house'), 0)
       + COALESCE((SELECT sum(r.reserved_usd) FROM budget_reservations r WHERE r.workspace_id = w.id AND r.task_id = p_task AND r.status = 'held'), 0) INTO task_usd;
  stopped_by := CASE WHEN p_task IS NOT NULL AND task_usd + p_usd > COALESCE(p_task_cap, w.task_cap_usd) THEN 'task'
    WHEN person_usd + p_usd > person_cap THEN 'person' WHEN day_usd + p_usd > w.day_cap_usd THEN 'day' WHEN month_usd + p_usd > w.month_cap_usd THEN 'month' END;
  IF stopped_by IS NULL THEN
    INSERT INTO workspace_budgets AS b VALUES (w.id, today, who, 0, p_usd) ON CONFLICT (workspace_id, day, person_id) DO UPDATE SET held_usd = b.held_usd + p_usd;
    INSERT INTO budget_reservations AS r (workspace_id, person_id, day, job_id, task_id, reserved_usd, status)
      VALUES (w.id, who, today, p_job, p_task, p_usd, 'held') RETURNING r.reservation_id INTO reservation_id;
  END IF;
  RETURN NEXT;
END $$;
-- Another 15 minutes for work that still runs. false: the hold is gone, so stop and hold again.
CREATE FUNCTION extend_budget(p_id UUID) RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM lock_limits();
  UPDATE budget_reservations SET expires_at = now() + interval '15 minutes' WHERE reservation_id = p_id AND workspace_id = app_ws() AND status = 'held';
  RETURN FOUND;
END $$;
CREATE FUNCTION release_budget(p_id UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$   -- the work failed and cost nothing
BEGIN PERFORM lock_limits(); PERFORM free_holds(ARRAY[p_id]); END $$;
-- What it really cost. The line in the ledger and the sum behind the limits are written together or not at all, so they can't differ.
-- Settling twice, or the same use on a second hold after a crash, counts once. Then the answer is false.
CREATE FUNCTION settle_budget(p_id UUID, p_usd NUMERIC, p_units NUMERIC, p_kind TEXT, p_provider TEXT, p_dedupe TEXT, p_agent UUID,
    p_model TEXT DEFAULT NULL, p_helper UUID DEFAULT NULL, p_run TEXT DEFAULT NULL, p_turn TEXT DEFAULT NULL, p_hand UUID DEFAULT NULL)
  RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r budget_reservations; fresh BOOLEAN;
BEGIN
  PERFORM lock_limits();
  SELECT * INTO r FROM budget_reservations WHERE reservation_id = p_id AND workspace_id = app_ws();
  IF r.reservation_id IS NULL THEN RAISE EXCEPTION 'no such hold'; END IF;
  IF r.status = 'settled' THEN RETURN false; END IF;
  INSERT INTO usage_ledger (workspace_id, person_id, day, agent_id, helper_id, task_id, run_id, turn_id, hand_id, kind, provider, model, units, cost_usd, reservation_id, dedupe_key)
    VALUES (r.workspace_id, (SELECT id FROM users WHERE id = r.person_id), r.day, p_agent, p_helper, r.task_id, p_run, p_turn, p_hand, p_kind, p_provider, p_model, p_units, p_usd, p_id, p_dedupe)
    ON CONFLICT (workspace_id, dedupe_key) DO NOTHING;
  fresh := FOUND;
  PERFORM free_holds(ARRAY[p_id]);                     -- does nothing when it ran out and was freed already
  IF fresh THEN
    INSERT INTO workspace_budgets AS b VALUES (r.workspace_id, r.day, r.person_id, p_usd, 0) ON CONFLICT (workspace_id, day, person_id) DO UPDATE SET spent_usd = b.spent_usd + p_usd;
  END IF;
  UPDATE budget_reservations SET status = 'settled', settled_usd = CASE WHEN fresh THEN p_usd ELSE 0 END WHERE reservation_id = p_id;
  RETURN fresh;
END $$;
-- Work on a person's or the team's own key. It shows in the ledger, and no limit counts it.
CREATE FUNCTION record_own_use(p_paid_by TEXT, p_usd NUMERIC, p_units NUMERIC, p_kind TEXT, p_provider TEXT, p_dedupe TEXT, p_agent UUID,
    p_model TEXT DEFAULT NULL, p_helper UUID DEFAULT NULL, p_task TEXT DEFAULT NULL, p_run TEXT DEFAULT NULL, p_turn TEXT DEFAULT NULL)
  RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_paid_by = 'house' THEN RAISE EXCEPTION 'our own money goes through reserve_budget and settle_budget'; END IF;
  INSERT INTO usage_ledger (workspace_id, person_id, day, agent_id, helper_id, task_id, run_id, turn_id, kind, provider, model, units, cost_usd, paid_by, dedupe_key)
    SELECT w.id, app_user_id(), (now() AT TIME ZONE w.time_zone)::date, p_agent, p_helper, p_task, p_run, p_turn, p_kind, p_provider, p_model, p_units, p_usd, p_paid_by, p_dedupe FROM workspaces w WHERE w.id = app_ws()
    ON CONFLICT (workspace_id, dedupe_key) DO NOTHING;
  RETURN FOUND;
END $$;
-- For what's counted and not priced. Takes them at once, or takes nothing. A negative number gives back what wasn't needed: a machine takes its
-- next 10 minutes before it runs them, so two that start together can't both get the last ones. Putting an app online takes one, and taking it down
-- gives it back, in the same transaction as its row. left_over is NULL when there's no limit.
CREATE FUNCTION take_units(p_kind TEXT, p_n BIGINT DEFAULT 1) RETURNS TABLE (ok BOOLEAN, left_over BIGINT) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w workspaces := lock_limits(); who UUID := app_user_id(); m DATE := date_trunc('month', now() AT TIME ZONE w.time_zone)::date; cap BIGINT; stop_at BIGINT; had BIGINT; everyone BIGINT;
BEGIN
  IF who IS NULL THEN RAISE EXCEPTION 'app.user_id is not set'; END IF;
  IF w.stopped_at IS NOT NULL AND p_n > 0 THEN RETURN QUERY SELECT false, 0::bigint; RETURN; END IF;
  cap := CASE p_kind WHEN 'private_messages' THEN w.monthly_private_messages WHEN 'computer_ms' THEN w.monthly_computer_ms WHEN 'browser_ms' THEN w.monthly_browser_ms
    WHEN 'storage_bytes' THEN w.storage_bytes WHEN 'made_apps' THEN w.made_apps END;
  stop_at := CASE p_kind WHEN 'computer_ms' THEN w.computer_stop_ms WHEN 'browser_ms' THEN w.browser_stop_ms END;
  IF p_kind IN ('storage_bytes', 'made_apps') THEN m := '1970-01-01'; who := '00000000-0000-0000-0000-000000000000'; END IF;
  SELECT COALESCE(sum(c.used) FILTER (WHERE c.person_id = who), 0), COALESCE(sum(c.used), 0) INTO had, everyone FROM workspace_counters c WHERE c.workspace_id = w.id AND c.month = m AND c.kind = p_kind;
  ok := p_n <= 0 OR (had + p_n <= COALESCE(cap, had + p_n) AND everyone + p_n <= COALESCE(stop_at, everyone + p_n));
  IF ok THEN
    everyone := GREATEST(everyone + p_n, 0);
    had := GREATEST(had + p_n, 0);
    INSERT INTO workspace_counters AS c VALUES (w.id, m, who, p_kind, had) ON CONFLICT (workspace_id, month, person_id, kind) DO UPDATE SET used = had;
  END IF;
  left_over := CASE WHEN COALESCE(cap, stop_at) IS NOT NULL THEN GREATEST(LEAST(cap - had, stop_at - everyone), 0) END;   -- LEAST passes over a NULL
  RETURN NEXT;
END $$;
-- What all Free workspaces together cost us today, held money included. Over the house's own limit free work waits, and paid work goes on.
CREATE FUNCTION free_spent_today() RETURNS NUMERIC LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(sum(b.spent_usd + b.held_usd), 0) FROM workspace_budgets b JOIN workspaces w ON w.id = b.workspace_id
  WHERE w.plan = 'free' AND b.day >= (now() AT TIME ZONE 'UTC')::date - 1 AND b.day = (now() AT TIME ZONE w.time_zone)::date $$;

-- ==== leaving and deleting
-- Takes a person out of the chosen workspace. Someone else can't see a leaver's own rows, so it can't be done from outside.
-- What they shared goes to p_to. Their sign-ins, keys, devices and linked chats end here. Their private chats stay closed, or go by the job that
-- empties their actors (workspaces.leaver_chats). The caller stops their schedules and running helpers, and writes the line in the log.
CREATE FUNCTION remove_member(p_user UUID, p_to UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ws UUID := app_ws(); me UUID := app_user_id(); mine TEXT; theirs TEXT;
BEGIN
  PERFORM lock_limits();                               -- two owners who leave at the same moment wait for each other
  SELECT role INTO mine FROM memberships WHERE workspace_id = ws AND user_id = me;
  SELECT role INTO theirs FROM memberships WHERE workspace_id = ws AND user_id = p_user;
  IF theirs IS NULL THEN RETURN; END IF;               -- gone already, so doing it again is harmless
  IF NOT (me = p_user OR mine = 'owner' OR (mine = 'admin' AND theirs <> 'owner')) OR mine IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED' USING ERRCODE = 'insufficient_privilege'; END IF;
  IF p_to = p_user OR NOT EXISTS (SELECT FROM memberships WHERE workspace_id = ws AND user_id = p_to AND role IN ('owner', 'admin')) THEN RAISE EXCEPTION 'pick an owner or an admin to take over'; END IF;
  IF theirs = 'owner' AND NOT EXISTS (SELECT FROM memberships WHERE workspace_id = ws AND user_id <> p_user AND role = 'owner') THEN RAISE EXCEPTION 'pick a new owner first'; END IF;
  UPDATE agents SET owner_id = p_to WHERE workspace_id = ws AND owner_id = p_user AND visibility <> 'private';
  UPDATE bases SET owner_user_id = p_to WHERE workspace_id = ws AND owner_user_id = p_user AND visibility <> 'private';
  UPDATE vault_connections SET status = 'off', status_since = now(), enc_access_token = '\x', enc_refresh_token = NULL WHERE workspace_id = ws AND owner_user_id = p_user AND visibility = 'workspace';
  DELETE FROM vault_connections WHERE workspace_id = ws AND owner_user_id = p_user AND visibility = 'private';
  DELETE FROM user_byo_keys WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM devices WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM one_time_codes WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM channel_identities WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM notifications WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM user_settings WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM helpers WHERE workspace_id = ws AND owner_user_id = p_user;
  DELETE FROM plugin_installs WHERE workspace_id = ws AND person_id = p_user;
  DELETE FROM agent_members WHERE workspace_id = ws AND user_id = p_user;
  DELETE FROM item_shares WHERE workspace_id = ws AND with_kind = 'person' AND with_id = p_user;
  DELETE FROM base_access WHERE workspace_id = ws AND subject_type = 'person' AND subject_id = p_user;
  UPDATE api_keys SET revoked_at = now() WHERE workspace_id = ws AND created_by = p_user AND revoked_at IS NULL;
  UPDATE compute_hands SET lease_epoch = lease_epoch + 1, controlled_by = NULL, control_ends_at = NULL WHERE workspace_id = ws AND person_id = p_user;   -- whatever still drives one is refused from now on
  DELETE FROM memberships WHERE workspace_id = ws AND user_id = p_user;
END $$;

-- What a deletion has to take down outside Postgres. Read it before Postgres lets go of these lists.
CREATE FUNCTION deletion_parts(p_job UUID) RETURNS TABLE (part TEXT, kind TEXT, workspace_id UUID, id TEXT, provider TEXT, external_id TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH j AS (SELECT * FROM deletion_jobs WHERE deletion_jobs.id = p_job)
  SELECT 'sites', 'site', s.workspace_id, s.slug, NULL, s.r2_manifest_key FROM published_sites s, j WHERE s.workspace_id = j.workspace_id
  UNION ALL SELECT 'computers', c.kind, c.workspace_id, c.hand_id::text, c.provider, c.external_id FROM compute_hands c, j WHERE c.state <> 'destroyed' AND (c.workspace_id = j.workspace_id OR (c.person_id = j.person_id AND c.kept))
  UNION ALL SELECT 'computers', 'copy', c.workspace_id, c.id::text, NULL, c.snapshot_id FROM computer_copies c, j WHERE c.workspace_id = j.workspace_id
  UNION ALL SELECT 'actors', 'agent', a.workspace_id, a.id::text, NULL, NULL FROM agents a, j WHERE a.workspace_id = j.workspace_id OR (a.owner_id = j.person_id AND a.visibility = 'private')
  UNION ALL SELECT 'actors', 'room', a.workspace_id, a.id::text, NULL, NULL FROM agents a, j WHERE a.workspace_id = j.workspace_id AND a.owner_kind = 'channel'
  UNION ALL SELECT 'actors', 'base', b.workspace_id, b.id::text, NULL, NULL FROM bases b, j WHERE b.workspace_id = j.workspace_id OR (b.owner_user_id = j.person_id AND b.visibility = 'private')
  UNION ALL SELECT 'actors', 'appdb', s.workspace_id, s.artifact_id, NULL, NULL FROM published_sites s, j WHERE s.workspace_id = j.workspace_id $$;
CREATE FUNCTION close_job(p_job UUID) RETURNS deletion_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$   -- shared by the two below
DECLARE j deletion_jobs;
BEGIN
  SELECT * INTO j FROM deletion_jobs WHERE id = p_job FOR UPDATE;
  IF j.id IS NULL THEN RAISE EXCEPTION 'no such job'; END IF;
  IF NOT j.parts_done @> ARRAY['sites', 'computers', 'actors', 'files', 'search'] THEN RAISE EXCEPTION 'the other stores go first: %', j.parts_done; END IF;
  UPDATE deletion_jobs SET parts_done = array_append(array_remove(parts_done, 'postgres'), 'postgres'), proof_json = proof_json || jsonb_build_object('postgres', jsonb_build_object('at', now())) WHERE id = p_job;
  RETURN j;
END $$;
CREATE FUNCTION delete_workspace(p_job UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j deletion_jobs := close_job(p_job);
BEGIN
  IF j.workspace_id IS NULL OR j.workspace_id IS DISTINCT FROM app_ws() THEN RAISE EXCEPTION 'that job is for something else'; END IF;
  UPDATE marketplace_items SET owner_workspace_id = NULL WHERE owner_workspace_id = j.workspace_id AND visibility = 'public';
  DELETE FROM audit_log WHERE workspace_id = j.workspace_id;
  DELETE FROM workspaces WHERE id = j.workspace_id;    -- the rest goes with it
END $$;
-- The person first leaves each workspace (remove_member), and the ones they're alone in are deleted. Only then does the account go.
CREATE FUNCTION delete_person(p_job UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j deletion_jobs := close_job(p_job); nobody CONSTANT UUID := '00000000-0000-0000-0000-000000000000';
BEGIN
  IF j.person_id IS NULL OR j.person_id IS DISTINCT FROM app_user_id() THEN RAISE EXCEPTION 'that job is for something else'; END IF;
  IF EXISTS (SELECT FROM memberships WHERE user_id = j.person_id) THEN RAISE EXCEPTION 'they are still in a workspace'; END IF;
  -- What they spent stays in the sums, under nobody.
  WITH gone AS (DELETE FROM workspace_budgets WHERE person_id = j.person_id RETURNING *)
    INSERT INTO workspace_budgets AS b SELECT workspace_id, day, nobody, spent_usd, held_usd FROM gone
    ON CONFLICT (workspace_id, day, person_id) DO UPDATE SET spent_usd = b.spent_usd + EXCLUDED.spent_usd, held_usd = b.held_usd + EXCLUDED.held_usd;
  UPDATE budget_reservations SET person_id = nobody WHERE person_id = j.person_id;
  DELETE FROM workspace_counters WHERE person_id = j.person_id;
  DELETE FROM users WHERE id = j.person_id;
END $$;

-- Gives every SECURITY DEFINER function to app_lookup, and lets only app_rw call it. What isn't SECURITY DEFINER runs as the caller.
-- Each later migration calls it at its end, beside close_tables().
CREATE FUNCTION close_functions() RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE f RECORD; BEGIN
  GRANT CREATE ON SCHEMA public TO app_lookup;
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname AS name FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO app_lookup', f.sig);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f.sig);
    IF NOT f.name = ANY (ARRAY['lock_limits', 'free_holds', 'close_job']) THEN   -- steps of the others, not for callers
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO app_rw', f.sig);
    END IF;
  END LOOP;
  REVOKE CREATE ON SCHEMA public FROM app_lookup;
END $$;
REVOKE ALL ON FUNCTION close_functions() FROM PUBLIC;
SELECT close_functions();
