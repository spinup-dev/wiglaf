-- Company features (gate G5). Runs after 0001_init.sql.
CREATE TABLE verified_domains (                        -- a company proved it owns this email domain
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  domain            TEXT NOT NULL CHECK (domain = lower(domain)),
  dns_token         TEXT NOT NULL,
  verified_at       TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, domain)
);
-- Anyone may say a domain is theirs, and only one can prove it. So a stranger can't block a company's domain, and a refusal
-- comes only after the proof, when it tells nobody anything new.
CREATE UNIQUE INDEX one_proven_owner ON verified_domains (domain) WHERE verified_at IS NOT NULL;
CREATE TABLE sso_connections (
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('oidc', 'saml')),
  issuer            TEXT NOT NULL,
  config_json       JSONB NOT NULL,                    -- no secrets
  enc_secret        BYTEA,
  certificates      TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(certificates) <= 2),  -- two at once, so one can be replaced
  required          BOOLEAN NOT NULL DEFAULT false,    -- true = no other way in, apart from one owner
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE directory_links (                         -- SCIM 2.0
  workspace_id      UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash        BYTEA NOT NULL UNIQUE,
  group_roles       JSONB NOT NULL DEFAULT '{}',       -- { "directory group": "admin" | "member" }
  last_sync_at      TIMESTAMPTZ
);
CREATE TABLE retention_rules (                         -- how long things are kept. No row: until someone deletes them
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  of_what           TEXT NOT NULL CHECK (of_what IN ('chats', 'log')),
  agent_id          UUID,                              -- one channel. NULL = the whole workspace
  keep_days         INTEGER CHECK (keep_days >= 1),    -- NULL = keep
  set_by            UUID REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE NULLS NOT DISTINCT (workspace_id, of_what, agent_id),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(workspace_id, id) ON DELETE CASCADE,
  CHECK (of_what = 'chats' OR agent_id IS NULL)        -- the log is one chain, so it has one age
);
CREATE TABLE legal_holds (                             -- nothing of these people is deleted until it ends. It wins over every rule above, and over deleting the workspace
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  people            UUID[] NOT NULL CHECK (cardinality(people) > 0),
  set_by            UUID REFERENCES users(id) ON DELETE SET NULL,
  since             TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at          TIMESTAMPTZ,
  UNIQUE (workspace_id, name)
);
CREATE TABLE siem_targets (                            -- the log, sent on to the company's own system
  id                UUID NOT NULL DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  url               TEXT NOT NULL CHECK (url LIKE 'https://%'),
  enc_secret        BYTEA,
  last_seq          BIGINT NOT NULL DEFAULT 0,         -- the last line of audit_log that they said they have. After a break it goes on from here, so none is lost or doubled
  last_sent_at      TIMESTAMPTZ,
  failing_since     TIMESTAMPTZ,
  last_error        TEXT,
  paused_at         TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, id)
);
CREATE TABLE data_jobs (                               -- bringing chats in, and taking everything out
  id                UUID PRIMARY KEY DEFAULT uuidv7(),
  workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  person_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('export', 'import')),
  of_what           TEXT NOT NULL,                     -- export: 'mine' or 'workspace'. import: 'chatgpt', 'claude', 'gemini', 'ours'
  state             TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'working', 'done', 'failed')),
  parts_done        TEXT[] NOT NULL DEFAULT '{}',      -- so a stop in the middle goes on where it was
  file_key          TEXT,                              -- what was brought, or what can be fetched
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at           TIMESTAMPTZ                        -- the finished export is gone after this
);
-- What an owner or an admin can rule out for everyone here. The gate reads it, so it holds through the API too.
ALTER TABLE workspaces
  ADD COLUMN allow_free_models BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN allow_public_apps BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN allowed_providers TEXT[];                 -- NULL = every connection

GRANT SELECT, INSERT, UPDATE, DELETE ON verified_domains, sso_connections, directory_links, retention_rules, legal_holds, siem_targets, data_jobs TO app_rw, app_lookup;

-- Sign-in starts from an email address, before a workspace is known.
CREATE FUNCTION resolve_sso(email_domain TEXT) RETURNS TABLE (connection_id UUID, workspace_id UUID, kind TEXT, required BOOLEAN)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT s.id, s.workspace_id, s.kind, s.required FROM verified_domains d JOIN sso_connections s USING (workspace_id)
     WHERE d.domain = lower(email_domain) AND d.verified_at IS NOT NULL $$;
CREATE FUNCTION resolve_directory(h BYTEA) RETURNS TABLE (workspace_id UUID)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT l.workspace_id FROM directory_links l WHERE l.token_hash = h $$;
-- The only way a single part of the log goes: the oldest lines, when the rule for the whole workspace says so and nothing is held.
CREATE FUNCTION trim_audit() RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE days INTEGER; n BIGINT;
BEGIN
  IF EXISTS (SELECT FROM legal_holds WHERE workspace_id = app_ws() AND ended_at IS NULL) THEN RETURN 0; END IF;
  SELECT keep_days INTO days FROM retention_rules WHERE workspace_id = app_ws() AND of_what = 'log';
  IF days IS NULL THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('audit:' || app_ws()::text, 0));
  -- Up to the first line that's young enough, and never the last one: the next line needs its number and hash.
  DELETE FROM audit_log a WHERE a.workspace_id = app_ws() AND a.seq < LEAST(
    COALESCE((SELECT min(b.seq) FROM audit_log b WHERE b.workspace_id = app_ws() AND b.at >= now() - make_interval(days => days)), 9223372036854775807),
    (SELECT max(b.seq) FROM audit_log b WHERE b.workspace_id = app_ws()));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
CREATE FUNCTION stop_on_hold() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$   -- on workspaces and on users, so it holds whoever deletes
BEGIN
  IF EXISTS (SELECT FROM legal_holds h WHERE h.ended_at IS NULL AND (h.workspace_id = OLD.id OR OLD.id = ANY (h.people))) THEN RAISE EXCEPTION 'a legal hold stands until it ends'; END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER hold_wins BEFORE DELETE ON workspaces FOR EACH ROW EXECUTE FUNCTION stop_on_hold();
CREATE TRIGGER hold_wins BEFORE DELETE ON users FOR EACH ROW EXECUTE FUNCTION stop_on_hold();

SELECT close_tables();
CREATE POLICY own ON data_jobs AS RESTRICTIVE USING (person_id = app_user_id());
SELECT close_functions();
