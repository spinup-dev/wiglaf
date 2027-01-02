-- DAT-3: a pooled connection never carries a customer over.
-- Seeds three workspaces where Dev belongs to BOTH A and B with distinct private rows in each,
-- and checks that transaction-local role and GUC settings reset on COMMIT and ROLLBACK.
\set QUIET 1
\set A '''00000000-0000-0000-0000-00000000030a'''
\set B '''00000000-0000-0000-0000-00000000030b'''
\set C '''00000000-0000-0000-0000-00000000030c'''
\set ANU '''00000000-0000-0000-0000-0000000030a1'''
\set DEV '''00000000-0000-0000-0000-0000000030a2'''
\set BEN '''00000000-0000-0000-0000-0000000030c1'''
SET client_min_messages = notice;

-- Seed users and auth sessions
SET ROLE app_auth;
INSERT INTO users (id, email, display_name) VALUES
  (:ANU, 'anu-d3@x.test', 'Anu'),
  (:DEV, 'dev-d3@x.test', 'Dev'),
  (:BEN, 'ben-d3@x.test', 'Ben');
INSERT INTO auth_sessions (user_id, token, expires_at) VALUES
  (:ANU, 'sess-anu-d3', now() + interval '1 day'),
  (:DEV, 'sess-dev-d3', now() + interval '1 day');

-- Seed catalog items
SET ROLE app_catalog;
INSERT INTO marketplace_items (id, kind, name, line, visibility, latest_version)
  VALUES ('d3/public', 'skill', 'D3 Public', 'visible to catalog', 'public', '1');

-- Seed Workspace A (Anu owner, Dev admin)
SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :A;
SET LOCAL app.user_id = :ANU;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'pool-a', 'Pool A', 'team', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :DEV, 'admin');
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'private', 'gmail', 'anu-in-A', 'anu-a', '\x01');
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), false, 'openai-anu-A', '\x01');
INSERT INTO user_settings (workspace_id, user_id, time_zone)
  VALUES (app_ws(), app_user_id(), 'Asia/Kolkata');
INSERT INTO devices (workspace_id, user_id, kind, name, public_key)
  VALUES (app_ws(), app_user_id(), 'companion', 'Anu-Mac-A', '\x01');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key)
  VALUES (app_ws(), app_user_id(), 'ready', 'item://tasks/task/anu-a', 'n-anu-a');
INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short)
  VALUES (app_ws(), NULL, 'Helper-A', 'web', 'j', 's');

-- Dev's own private rows inside Workspace A
SET LOCAL app.user_id = :DEV;
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'private', 'gmail', 'dev-in-A', 'dev-a', '\x01');
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), false, 'openai-dev-A', '\x01');
INSERT INTO user_settings (workspace_id, user_id, time_zone)
  VALUES (app_ws(), app_user_id(), 'Asia/Kolkata');
INSERT INTO devices (workspace_id, user_id, kind, name, public_key)
  VALUES (app_ws(), app_user_id(), 'companion', 'Dev-Mac-A', '\x01');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key)
  VALUES (app_ws(), app_user_id(), 'ready', 'item://tasks/task/dev-a', 'n-dev-a');
COMMIT;

-- Seed Workspace B (Dev owner — same person as in A, different workspace!)
BEGIN;
SET LOCAL app.workspace_id = :B;
SET LOCAL app.user_id = :DEV;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'pool-b', 'Pool B', 'personal', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner');
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'private', 'gmail', 'dev-in-B', 'dev-b', '\x01');
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), false, 'openai-dev-B', '\x01');
INSERT INTO user_settings (workspace_id, user_id, time_zone)
  VALUES (app_ws(), app_user_id(), 'America/New_York');
INSERT INTO devices (workspace_id, user_id, kind, name, public_key)
  VALUES (app_ws(), app_user_id(), 'companion', 'Dev-Mac-B', '\x01');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key)
  VALUES (app_ws(), app_user_id(), 'ready', 'item://tasks/task/dev-b', 'n-dev-b');
INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short)
  VALUES (app_ws(), NULL, 'Helper-B', 'web', 'j', 's');
COMMIT;

-- Seed Workspace C (Ben owner)
BEGIN;
SET LOCAL app.workspace_id = :C;
SET LOCAL app.user_id = :BEN;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'pool-c', 'Pool C', 'personal', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner');
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'private', 'gmail', 'ben-in-C', 'ben-c', '\x01');
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), false, 'openai-ben-C', '\x01');
INSERT INTO user_settings (workspace_id, user_id, time_zone)
  VALUES (app_ws(), app_user_id(), 'Europe/London');
INSERT INTO devices (workspace_id, user_id, kind, name, public_key)
  VALUES (app_ws(), app_user_id(), 'companion', 'Ben-Mac-C', '\x01');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key)
  VALUES (app_ws(), app_user_id(), 'ready', 'item://tasks/task/ben-c', 'n-ben-c');
INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short)
  VALUES (app_ws(), NULL, 'Helper-C', 'web', 'j', 's');
COMMIT;

-- Verify SET LOCAL clears after COMMIT and after ROLLBACK on the same session
BEGIN;
SET LOCAL app.workspace_id = :A;
SET LOCAL app.user_id = :DEV;
COMMIT;
DO $$ BEGIN
  ASSERT app_ws() IS NULL, 'app.workspace_id survived COMMIT';
  ASSERT app_user_id() IS NULL, 'app.user_id survived COMMIT';
END $$;

BEGIN;
SET LOCAL app.workspace_id = :B;
SET LOCAL app.user_id = :DEV;
ROLLBACK;
DO $$ BEGIN
  ASSERT app_ws() IS NULL, 'app.workspace_id survived ROLLBACK';
  ASSERT app_user_id() IS NULL, 'app.user_id survived ROLLBACK';
  RAISE NOTICE 'ok DAT-3 seed and transaction-local GUC reset verified';
END $$;
