-- DEL-1: the database lets go of a workspace and of a person.
-- With a row in every workspace table, delete_workspace(job) leaves none, and delete_person(job) leaves
-- the workspace's rows with no name on them. app_rw can do neither by itself.
\set QUIET 1
\set A '''00000000-0000-0000-0000-00000000d00a'''
\set B '''00000000-0000-0000-0000-00000000d00b'''
\set ANU '''00000000-0000-0000-0000-00000000d0a1'''
\set DEV '''00000000-0000-0000-0000-00000000d0a2'''
\set BEN '''00000000-0000-0000-0000-00000000d0b1'''
\set CH_A '''00000000-0000-0000-0000-00000000d0e3'''
\set BASE_A '''00000000-0000-0000-0000-00000000d0ba'''
\set BIND_A '''00000000-0000-0000-0000-00000000dcb1'''
\set JOB_WS '''00000000-0000-0000-0000-00000000de01'''
\set JOB_BEN '''00000000-0000-0000-0000-00000000de02'''
SET client_min_messages = notice;

CREATE FUNCTION pg_temp.rows_of(ws UUID) RETURNS TABLE (t TEXT, n BIGINT) LANGUAGE plpgsql AS $$
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' AND NOT a.attisdropped
    WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND c.relname <> 'deletion_jobs'
    ORDER BY 1
  LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE workspace_id = $1', t) INTO n USING ws;
    RETURN NEXT;
  END LOOP;
END $$;

-- Seed users
SET ROLE app_auth;
INSERT INTO users (id, email, display_name) VALUES
  (:ANU, 'anu-del@x.test', 'Anu'),
  (:DEV, 'dev-del@x.test', 'Dev'),
  (:BEN, 'ben-del@x.test', 'Ben');

-- Seed workspaces A and B
SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :A;
SET LOCAL app.user_id = :ANU;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'del-a', 'Del A', 'team', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :DEV, 'admin');
COMMIT;

BEGIN;
SET LOCAL app.workspace_id = :B;
SET LOCAL app.user_id = :DEV;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
  VALUES (app_ws(), 'del-b', 'Del B', 'team', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role)
  VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :BEN, 'member');
COMMIT;

-- Seed marketplace items owned by A (one public, one org_only)
SET ROLE app_catalog;
INSERT INTO marketplace_items (id, kind, name, line, visibility, owner_workspace_id, latest_version) VALUES
  ('del/public-pack', 'plugin', 'Public Pack', 'stays after delete', 'public', :A, '1'),
  ('del/private-pack', 'skill', 'Private Pack', 'goes with A', 'org_only', :A, NULL);

-- Populate a row in EVERY table with workspace_id for A
SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :A;
SET LOCAL app.user_id = :ANU;
DO $$
DECLARE
  ws UUID := app_ws();
  me UUID := app_user_id();
  dev UUID := '00000000-0000-0000-0000-00000000d0a2';
  ch UUID := '00000000-0000-0000-0000-00000000d0e3';
  bs UUID := '00000000-0000-0000-0000-00000000d0ba';
  bd UUID := '00000000-0000-0000-0000-00000000dcb1';
  res UUID;
BEGIN
  INSERT INTO invitations (workspace_id, email, role, token_hash, invited_by) VALUES (ws, 'inv@x.test', 'member', sha256('del-inv'), me);
  INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title) VALUES (ch, ws, 'assistant', 'channel', me, 'members', 'launch');
  INSERT INTO agent_members VALUES (ws, ch, dev);
  INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short) VALUES (ws, NULL, 'Scout', 'web', 'j', 's');
  INSERT INTO channel_helpers SELECT ws, ch, id, me FROM helpers WHERE workspace_id = ws AND name = 'Scout';
  INSERT INTO user_settings (workspace_id, user_id) VALUES (ws, me);
  INSERT INTO mcp_servers (workspace_id, name, url, auth, added_by) VALUES (ws, 'M', 'https://m.test', 'oauth', me);
  INSERT INTO vault_connections (workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token) VALUES (ws, me, 'gmail', 'a@x.test', '1', '\x01');
  INSERT INTO connection_helpers (workspace_id, connection_id) SELECT ws, id FROM vault_connections;
  INSERT INTO user_byo_keys (workspace_id, user_id, provider, enc_api_key) VALUES (ws, me, 'openai', '\x01');
  INSERT INTO api_keys (workspace_id, principal_type, principal_id, name, key_hash, last_four, scopes, created_by) VALUES (ws, 'person', me, 'k', sha256('del-key'), '1234', '{}', me);
  INSERT INTO plugin_installs (workspace_id, item_id, version, bundle_sha256, source, granted_permissions, approved_by, approval_id) VALUES (ws, 'i', '1', 'h', 'catalog', '{}', me, 'ap');
  INSERT INTO workspace_blocks (workspace_id, block_id, version, changed_by) VALUES (ws, 'docs', '1', me);
  INSERT INTO bases (id, workspace_id, name, owner_user_id, visibility) VALUES (bs, ws, 'Customers', me, 'workspace');
  INSERT INTO base_access VALUES (ws, bs, 'person', dev, 'read');
  INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, agent_id, updated_at) VALUES (ws, 'item://docs/doc/1', 'docs', 'doc', 'Doc 1', ch, now());
  INSERT INTO item_links VALUES (ws, 'item://docs/doc/1', 'item://docs/doc/2', 'made_from', NULL);
  INSERT INTO item_shares (workspace_id, ref, with_kind, with_id) VALUES (ws, 'item://docs/doc/1', 'person', dev);
  INSERT INTO published_sites (slug, workspace_id, agent_id, artifact_id, version, version_hash, r2_manifest_key, approved_by, approved_at, approval_id) VALUES ('del-site', ws, ch, 'art', 1, 'h', 'k', me, now(), 'ap');
  INSERT INTO reports (kind, workspace_id, person_id, about) VALUES ('answer', ws, me, 'm');
  INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, external_id, state) VALUES (ws, 'sandbox_t2', 'zeish', me, true, 'vm1', 'running');
  INSERT INTO computer_copies (workspace_id, person_id, name, snapshot_id) VALUES (ws, me, 'copy', 's');
  INSERT INTO repo_setups (workspace_id, repo) VALUES (ws, 'l/w');
  INSERT INTO devices (workspace_id, user_id, kind, name, public_key) VALUES (ws, me, 'companion', 'Mac', '\x01');
  INSERT INTO channel_bindings (id, workspace_id, provider, url_token_hash, enc_credentials, created_by) VALUES (bd, ws, 'telegram', sha256('del-tok'), '\x01', me);
  INSERT INTO channel_identities VALUES (ws, bd, 'tg1', me, now());
  INSERT INTO inbound_messages (workspace_id, binding_id, external_message_id) VALUES (ws, bd, 'm1');
  INSERT INTO one_time_codes (code_hash, workspace_id, user_id, for_what) VALUES (sha256('del-code'), ws, me, 'pair:companion');
  INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key) VALUES (ws, me, 'ready', 'item://docs/doc/1', 'n1');
  INSERT INTO idempotency_keys (workspace_id, user_id, key, request_hash) VALUES (ws, me, 'k1', sha256('r'));
  INSERT INTO subscriptions (workspace_id, provider, external_id, status) VALUES (ws, 'stripe', 'sub-del', 'active');
  SELECT reservation_id INTO res FROM reserve_budget('j1', 0.5);
  PERFORM settle_budget(res, 0.2, 100, 'llm', 'p', 'del-u1', ch, 'm');
  PERFORM take_units('private_messages');
  PERFORM append_audit('person', me::text, me, 'did', NULL, NULL, '{}');
  INSERT INTO verified_domains (workspace_id, domain, dns_token) VALUES (ws, 'del-co.test', 'tok');
  INSERT INTO sso_connections (workspace_id, kind, issuer, config_json) VALUES (ws, 'oidc', 'https://idp.test', '{}');
  INSERT INTO directory_links (workspace_id, token_hash) VALUES (ws, sha256('dir-del'));
  INSERT INTO retention_rules (workspace_id, of_what, keep_days, set_by) VALUES (ws, 'log', 30, me);
  INSERT INTO legal_holds (workspace_id, name, people, set_by) VALUES (ws, 'HoldA', ARRAY[me], me);
  INSERT INTO siem_targets (workspace_id, name, url) VALUES (ws, 'siem', 'https://siem.test');
  INSERT INTO data_jobs (workspace_id, person_id, kind, of_what) VALUES (ws, me, 'export', 'mine');
END $$;
INSERT INTO deletion_jobs (id, workspace_id, asked_by) VALUES (:JOB_WS, app_ws(), app_user_id());
COMMIT;

-- Confirm EVERY table with workspace_id has at least one row for A
RESET ROLE;
DO $$
DECLARE empty_tables TEXT;
BEGIN
  SELECT string_agg(t, ' ') INTO empty_tables FROM pg_temp.rows_of('00000000-0000-0000-0000-00000000d00a') WHERE n = 0;
  ASSERT empty_tables IS NULL, 'unseeded workspace tables: ' || empty_tables;
END $$;

-- app_rw cannot delete workspaces, users, audit_log, or memberships directly
SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :A;
SET LOCAL app.user_id = :ANU;
DO $$ BEGIN DELETE FROM workspaces; RAISE EXCEPTION 'app_rw deleted workspaces'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN DELETE FROM users; RAISE EXCEPTION 'app_rw deleted users'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN DELETE FROM audit_log; RAISE EXCEPTION 'app_rw deleted audit_log'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN DELETE FROM memberships; RAISE EXCEPTION 'app_rw deleted memberships'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

-- delete_workspace refuses when other stores are not done yet, and while a legal hold is active
DO $$ BEGIN
  PERFORM delete_workspace('00000000-0000-0000-0000-00000000de01');
  RAISE EXCEPTION 'deleted before other stores';
EXCEPTION WHEN raise_exception THEN
  ASSERT SQLERRM LIKE 'the other stores go first%', SQLERRM;
END $$;

UPDATE deletion_jobs SET parts_done = '{sites,computers,actors,files,search}' WHERE id = :JOB_WS;

DO $$ BEGIN
  PERFORM delete_workspace('00000000-0000-0000-0000-00000000de01');
  RAISE EXCEPTION 'deleted under legal hold';
EXCEPTION WHEN raise_exception THEN
  ASSERT SQLERRM LIKE 'a legal hold%', SQLERRM;
END $$;

UPDATE legal_holds SET ended_at = now();
SELECT delete_workspace(:JOB_WS) \g /dev/null
COMMIT;

-- Verify EVERY workspace table has 0 rows for A, while B and public marketplace item survive
RESET ROLE;
DO $$
DECLARE leftover TEXT;
BEGIN
  SELECT string_agg(t, ' ') INTO leftover FROM pg_temp.rows_of('00000000-0000-0000-0000-00000000d00a') WHERE n > 0;
  ASSERT leftover IS NULL, 'rows left after delete_workspace: ' || leftover;
  ASSERT NOT EXISTS (SELECT FROM workspaces WHERE id = '00000000-0000-0000-0000-00000000d00a'), 'workspace A still exists';
  ASSERT EXISTS (SELECT FROM workspaces WHERE id = '00000000-0000-0000-0000-00000000d00b'), 'workspace B was harmed';
  ASSERT EXISTS (SELECT FROM marketplace_items WHERE id = 'del/public-pack' AND owner_workspace_id IS NULL), 'public marketplace item lost';
  ASSERT NOT EXISTS (SELECT FROM marketplace_items WHERE id = 'del/private-pack'), 'org_only item survived';
  ASSERT (SELECT 'postgres' = ANY (parts_done) AND proof_json ? 'postgres' FROM deletion_jobs WHERE id = '00000000-0000-0000-0000-00000000de01');
END $$;

-- Seed Ben's activity in workspace B plus auth rows, then run delete_person(job)
INSERT INTO usage_ledger (workspace_id, person_id, day, agent_id, kind, provider, model, units, cost_usd, dedupe_key)
  VALUES (:B, :BEN, '2027-01-01', gen_random_uuid(), 'llm', 'p', 'm', 100, 0.7, 'ben-u1');
INSERT INTO workspace_budgets VALUES
  (:B, '2026-12-01', :BEN, 0.7, 0),
  (:B, '2026-12-01', '00000000-0000-0000-0000-000000000000', 0.1, 0);
INSERT INTO budget_reservations (workspace_id, person_id, day, job_id, reserved_usd, status)
  VALUES (:B, :BEN, '2026-12-01', 'ben-j', 0.2, 'settled');
INSERT INTO workspace_counters VALUES (:B, '2027-01-01', :BEN, 'private_messages', 5);
INSERT INTO workspace_blocks (workspace_id, block_id, version, changed_by) VALUES (:B, 'tasks', '1', :BEN);
INSERT INTO invitations (workspace_id, email, role, token_hash, invited_by) VALUES (:B, 'guest@x.test', 'member', sha256('b-inv'), :BEN);
INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title) VALUES
  ('00000000-0000-0000-0000-00000000d0b9', :B, 'assistant', 'person', :BEN, 'private', 'Ben Private'),
  ('00000000-0000-0000-0000-00000000d0b8', :B, 'assistant', 'channel', :DEV, 'workspace', 'B Channel');
INSERT INTO published_sites (slug, workspace_id, agent_id, artifact_id, version, version_hash, r2_manifest_key, approved_by, approved_at, approval_id)
  VALUES ('b-site', :B, '00000000-0000-0000-0000-00000000d0b8', 'art-b', 1, 'h', 'k', :BEN, now(), 'ap-b');
INSERT INTO auth_sessions (user_id, token, expires_at) VALUES (:BEN, 'ben-tok', now() + interval '1 day');
INSERT INTO auth_accounts (user_id, account_id, provider_id) VALUES (:BEN, 'g-ben', 'google');
INSERT INTO deletion_jobs (id, person_id, asked_by, parts_done)
  VALUES (:JOB_BEN, :BEN, :BEN, '{sites,computers,actors,files,search}');

-- app_auth also cannot DELETE FROM users directly
SET ROLE app_auth;
DO $$ BEGIN DELETE FROM users WHERE id = '00000000-0000-0000-0000-00000000d0b1'; RAISE EXCEPTION 'app_auth deleted user'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;

-- app_rw runs delete_person after remove_member
SET ROLE app_rw;
BEGIN;
SET LOCAL app.user_id = :BEN;
DO $$ BEGIN
  PERFORM delete_person('00000000-0000-0000-0000-00000000de02');
  RAISE EXCEPTION 'deleted member still in workspace';
EXCEPTION WHEN raise_exception THEN
  ASSERT SQLERRM = 'they are still in a workspace', SQLERRM;
END $$;
SET LOCAL app.workspace_id = :B;
SELECT remove_member(:BEN, :DEV) \g /dev/null
INSERT INTO legal_holds (workspace_id, name, people) VALUES (app_ws(), 'HoldBen', ARRAY[app_user_id()]);
DO $$ BEGIN
  PERFORM delete_person('00000000-0000-0000-0000-00000000de02');
  RAISE EXCEPTION 'deleted person under legal hold';
EXCEPTION WHEN raise_exception THEN
  ASSERT SQLERRM LIKE 'a legal hold%', SQLERRM;
END $$;
UPDATE legal_holds SET ended_at = now();
SELECT delete_person(:JOB_BEN) \g /dev/null
COMMIT;

-- Verify Ben is gone, auth rows gone, private agent gone, and B's rows remain with no name on them
RESET ROLE;
DO $$
DECLARE
  ben UUID := '00000000-0000-0000-0000-00000000d0b1';
  nobody UUID := '00000000-0000-0000-0000-000000000000';
BEGIN
  ASSERT NOT EXISTS (SELECT FROM users WHERE id = ben), 'Ben still in users';
  ASSERT NOT EXISTS (SELECT FROM auth_sessions WHERE user_id = ben), 'Ben session survived';
  ASSERT NOT EXISTS (SELECT FROM auth_accounts WHERE user_id = ben), 'Ben account survived';
  ASSERT NOT EXISTS (SELECT FROM agents WHERE title = 'Ben Private'), 'Ben private agent survived';
  ASSERT NOT EXISTS (SELECT FROM workspace_counters WHERE person_id = ben), 'Ben counters survived';
  ASSERT NOT EXISTS (SELECT FROM workspace_budgets WHERE person_id = ben), 'Ben budget row kept person_id';
  ASSERT NOT EXISTS (SELECT FROM budget_reservations WHERE person_id = ben), 'Ben reservation kept person_id';
  ASSERT (SELECT person_id IS NULL FROM usage_ledger WHERE dedupe_key = 'ben-u1'), 'usage_ledger still names Ben';
  ASSERT (SELECT changed_by IS NULL FROM workspace_blocks WHERE workspace_id = '00000000-0000-0000-0000-00000000d00b' AND block_id = 'tasks'), 'workspace_blocks still names Ben';
  ASSERT (SELECT invited_by IS NULL FROM invitations WHERE workspace_id = '00000000-0000-0000-0000-00000000d00b'), 'invitations still names Ben';
  ASSERT (SELECT approved_by IS NULL FROM published_sites WHERE slug = 'b-site'), 'published_sites still names Ben';
  ASSERT (SELECT spent_usd FROM workspace_budgets WHERE workspace_id = '00000000-0000-0000-0000-00000000d00b' AND day = '2026-12-01' AND person_id = nobody) = 0.8, 'budget total changed';
  ASSERT (SELECT 'postgres' = ANY (parts_done) AND proof_json ? 'postgres' FROM deletion_jobs WHERE id = '00000000-0000-0000-0000-00000000de02');
  RAISE NOTICE 'ok DEL-1 workspace and person deletions leave no trace and keep workspace rows anonymous';
END $$;
