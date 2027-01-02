-- DAT-11: what is one person's own stays theirs inside a workspace too.
-- A colleague with the same workspace set reads 0 rows of their private connections, keys, notices, settings, devices,
-- and every other per-person table.
\set QUIET 1
\set WS '''00000000-0000-0000-0000-00000000011a'''
\set ANU '''00000000-0000-0000-0000-0000000011a1'''
\set DEV '''00000000-0000-0000-0000-0000000011a2'''
\set AGENT_PRIV '''00000000-0000-0000-0000-0000000011e1'''
\set BASE_PRIV '''00000000-0000-0000-0000-0000000011b1'''
SET client_min_messages = notice;

SET ROLE app_auth;
INSERT INTO users (id, email, display_name) VALUES
  (:ANU, 'anu11@x.test', 'Anu'),
  (:DEV, 'dev11@x.test', 'Dev');

SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :WS;
SET LOCAL app.user_id = :ANU;

INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'ws-11', 'Team 11', 'team', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :DEV, 'admin');

-- Anu's private rows across every per-person table
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'private', 'gmail', 'anu-private@x.test', 'ext-1', '\x01');
INSERT INTO connection_helpers (workspace_id, connection_id)
  SELECT app_ws(), id FROM vault_connections;
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), false, 'openai', '\x01');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key)
  VALUES (app_ws(), app_user_id(), 'needs_you', 'item://tasks/task/11', 'notif-11');
INSERT INTO user_settings (workspace_id, user_id, time_zone)
  VALUES (app_ws(), app_user_id(), 'Asia/Kolkata');
INSERT INTO devices (workspace_id, user_id, kind, name, public_key)
  VALUES (app_ws(), app_user_id(), 'companion', 'Anu Mac', '\x01');
INSERT INTO one_time_codes (code_hash, workspace_id, user_id, for_what)
  VALUES (sha256('code-11'), app_ws(), app_user_id(), 'pair:companion');
INSERT INTO idempotency_keys (workspace_id, user_id, key, request_hash)
  VALUES (app_ws(), app_user_id(), 'idem-11', sha256('req'));
INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short)
  VALUES (app_ws(), app_user_id(), 'AnuHelper', 'web', 'job', 'short');
INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title)
  VALUES (:AGENT_PRIV, app_ws(), 'assistant', 'person', app_user_id(), 'private', 'Anu Private');
INSERT INTO bases (id, workspace_id, name, owner_user_id, visibility)
  VALUES (:BASE_PRIV, app_ws(), 'Anu Private Base', app_user_id(), 'private');
INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, body_text, agent_id, updated_at)
  VALUES (app_ws(), 'item://docs/doc/11', 'docs', 'doc', 'Secret Salary Sheet', 'confidential compensation', :AGENT_PRIV, now());
INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, external_id, state)
  VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), true, 'vm-anu-11', 'running');
INSERT INTO computer_copies (workspace_id, person_id, name, snapshot_id)
  VALUES (app_ws(), app_user_id(), 'Anu Copy', 'snap-11');
INSERT INTO plugin_installs (workspace_id, person_id, item_id, version, bundle_sha256, source, granted_permissions, approved_by, approval_id)
  VALUES (app_ws(), app_user_id(), 'acme/priv', '1.0.0', 'h', 'catalog', '{}', app_user_id(), 'ap-11');
INSERT INTO reports (kind, workspace_id, person_id, about)
  VALUES ('help', app_ws(), app_user_id(), 'private-report');
INSERT INTO data_jobs (workspace_id, person_id, kind, of_what)
  VALUES (app_ws(), app_user_id(), 'export', 'mine');

-- Anu sees all of their own rows
DO $$
DECLARE
  t TEXT;
  n INT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'vault_connections', 'connection_helpers', 'user_byo_keys', 'notifications',
    'user_settings', 'devices', 'one_time_codes', 'idempotency_keys',
    'helpers', 'agents', 'bases', 'library_items',
    'compute_hands', 'computer_copies', 'plugin_installs', 'reports', 'data_jobs'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM %I', t) INTO n;
    ASSERT n = 1, 'owner Anu should see 1 row in ' || t || ', got ' || n;
  END LOOP;
  ASSERT (SELECT count(*) FROM find_library('salary')) = 1, 'Anu should find own library item';
END $$;
COMMIT;

-- Colleague Dev in the SAME workspace reads 0 rows of every private table
BEGIN;
SET LOCAL app.workspace_id = :WS;
SET LOCAL app.user_id = :DEV;

DO $$
DECLARE
  t TEXT;
  n INT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'vault_connections', 'connection_helpers', 'user_byo_keys', 'notifications',
    'user_settings', 'devices', 'one_time_codes', 'idempotency_keys',
    'helpers', 'agents', 'bases', 'library_items',
    'compute_hands', 'computer_copies', 'plugin_installs', 'reports', 'data_jobs'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM %I', t) INTO n;
    ASSERT n = 0, 'colleague Dev leaked rows from ' || t || ': ' || n;
  END LOOP;
  ASSERT (SELECT count(*) FROM find_library('salary')) = 0, 'colleague Dev found private item via find_library';
END $$;

-- Colleague Dev cannot forge or insert private rows under Anu's user_id
DO $$ BEGIN
  INSERT INTO vault_connections (workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token)
    VALUES (app_ws(), '00000000-0000-0000-0000-0000000011a1', 'gmail', 'spoof', 'ext-spoof', '\x01');
  RAISE EXCEPTION 'Dev inserted vault_connection for Anu';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$ BEGIN
  INSERT INTO user_byo_keys (workspace_id, user_id, provider, enc_api_key)
    VALUES (app_ws(), '00000000-0000-0000-0000-0000000011a1', 'openai', '\x01');
  RAISE EXCEPTION 'Dev inserted user_byo_key for Anu';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$ BEGIN
  INSERT INTO user_settings (workspace_id, user_id)
    VALUES (app_ws(), '00000000-0000-0000-0000-0000000011a1');
  RAISE EXCEPTION 'Dev inserted user_settings for Anu';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

DO $$ BEGIN
  INSERT INTO devices (workspace_id, user_id, kind, name)
    VALUES (app_ws(), '00000000-0000-0000-0000-0000000011a1', 'phone', 'Spoof');
  RAISE EXCEPTION 'Dev inserted device for Anu';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
COMMIT;

-- With workspace set and NO user set, 0 private rows are visible
BEGIN;
SET LOCAL app.workspace_id = :WS;
DO $$
DECLARE
  t TEXT;
  n INT;
BEGIN
  FOREACH t IN ARRAY ARRAY['vault_connections', 'user_byo_keys', 'notifications', 'user_settings', 'devices'] LOOP
    EXECUTE format('SELECT count(*) FROM %I', t) INTO n;
    ASSERT n = 0, 'null user leaked rows from ' || t;
  END LOOP;
END $$;
COMMIT;

-- Explicitly shared connection / key becomes visible to Dev while private ones stay hidden
BEGIN;
SET LOCAL app.workspace_id = :WS;
SET LOCAL app.user_id = :ANU;
INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token)
  VALUES (app_ws(), app_user_id(), 'workspace', 'slack', 'team-slack', 'ext-shared', '\x02');
INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key)
  VALUES (app_ws(), app_user_id(), true, 'anthropic', '\x02');
COMMIT;

BEGIN;
SET LOCAL app.workspace_id = :WS;
SET LOCAL app.user_id = :DEV;
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM vault_connections) = 1, 'Dev should see only the 1 workspace-shared connection';
  ASSERT (SELECT account_label FROM vault_connections) = 'team-slack';
  ASSERT (SELECT count(*) FROM user_byo_keys) = 1, 'Dev should see only the 1 shared key';
  ASSERT (SELECT provider FROM user_byo_keys) = 'anthropic';
  RAISE NOTICE 'ok DAT-11 colleague reads 0 private rows and sees only explicitly shared ones';
END $$;
COMMIT;
