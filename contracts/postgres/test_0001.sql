-- Run on an empty database after 0001_init.sql and 0002_company.sql, as a superuser: psql -v ON_ERROR_STOP=1 -f test_0001.sql
-- Each check says "ok" and what it proved. Most of them are faults that were really there once.
-- A superuser passes every row rule, so each check first takes the role that the app has.
\set QUIET 1
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set ANU '''00000000-0000-0000-0000-0000000000a1'''
\set DEV '''00000000-0000-0000-0000-0000000000a2'''
\set BEN '''00000000-0000-0000-0000-0000000000b1'''
SET client_min_messages = notice;

-- ==== two customers. Anu owns A, and Dev is in A and owns B. Ben is a member of B
SET ROLE app_auth;
INSERT INTO users (id, email, display_name) VALUES (:ANU, 'anu@x.test', 'Anu'), (:DEV, 'dev@x.test', 'Dev'), (:BEN, 'ben@x.test', 'Ben');
SET ROLE app_rw;
BEGIN;
SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES (app_ws(), 'a', 'A', 'personal', 1, 1, 1, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role) VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :DEV, 'admin');
INSERT INTO vault_connections (workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token) VALUES (app_ws(), app_user_id(), 'gmail', 'anu@x.test', '1', 'x');
INSERT INTO channel_bindings (id, workspace_id, provider, url_token_hash, enc_credentials, created_by) VALUES ('00000000-0000-0000-0000-00000000cb01', app_ws(), 'telegram', sha256('tokA'), 'x', app_user_id());
INSERT INTO channel_bindings (workspace_id, provider, external_id, created_by) VALUES (app_ws(), 'slack', 'T-ONE', app_user_id());
COMMIT;
BEGIN;
SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES (app_ws(), 'b', 'B', 'personal', 20, 5, 2, app_user_id());
INSERT INTO memberships (workspace_id, user_id, role) VALUES (app_ws(), app_user_id(), 'owner'), (app_ws(), :BEN, 'member');
COMMIT;

-- ==== one customer never sees another
RESET ROLE;
CREATE FUNCTION pg_temp.open_tables() RETURNS TEXT LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(c.relname, ' '), '') FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id'
  WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND NOT (c.relrowsecurity AND c.relforcerowsecurity AND EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid)) $$;
DO $$ BEGIN
  ASSERT pg_temp.open_tables() = '', 'tables with a workspace_id and no forced row rule: ' || pg_temp.open_tables();
  CREATE TABLE planted (workspace_id UUID); ASSERT pg_temp.open_tables() = 'planted', 'a table without a rule is not noticed'; DROP TABLE planted;
  RAISE NOTICE 'ok 1 every table with a workspace has a forced rule, and a new one without is noticed'; END $$;
DO $$ DECLARE bad TEXT; BEGIN
  SELECT string_agg(table_name || '.' || column_name, ' ') INTO bad FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name IN ('privacy', 'privacy_tier', 'privacy_taint') AND (is_nullable = 'YES' OR column_default IS DISTINCT FROM '''private_no_train''::text');
  ASSERT bad IS NULL, 'these start open: ' || bad;
  RAISE NOTICE 'ok 2 nothing starts out public'; END $$;
SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM vault_connections; ASSERT n = 0, 'B sees A''s sign-ins';
  SELECT count(*) INTO n FROM channel_bindings; ASSERT n = 0, 'a binding leaks';
  SELECT count(*) INTO n FROM workspaces; ASSERT n = 1, 'inside B, Dev''s other workspace shows';
  SELECT count(*) INTO n FROM memberships WHERE workspace_id <> app_ws(); ASSERT n = 0, 'inside B, Dev''s place in A shows';
  SELECT count(*) INTO n FROM users; ASSERT n = 2, 'B sees people it has nothing to do with';
  RAISE NOTICE 'ok 3 inside B nothing of A shows, also not to someone who is in both'; END $$;
DO $$ BEGIN INSERT INTO vault_connections (workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token) VALUES ('00000000-0000-0000-0000-00000000000a', app_user_id(), 'gmail', 'x', '2', 'x'); RAISE EXCEPTION 'no';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 4 B cannot write into A'; END $$;
DO $$ BEGIN INSERT INTO memberships (workspace_id, user_id, role) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000b1', 'owner'); RAISE EXCEPTION 'no';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 5 B cannot add someone to A'; END $$;
-- Two customers and one house bot.
DO $$ BEGIN INSERT INTO inbound_messages (workspace_id, binding_id, external_message_id) VALUES (app_ws(), '00000000-0000-0000-0000-00000000cb01', 'm1'); RAISE EXCEPTION 'B took a message of A''s bot';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END $$;
DO $$ BEGIN INSERT INTO channel_bindings (workspace_id, provider, external_id) VALUES (app_ws(), 'slack', 'T-ONE'); RAISE EXCEPTION 'one Slack team, two customers';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'ok 6 B cannot touch A''s bindings: neither a message''s number nor its Slack team'; END $$;
INSERT INTO channel_bindings (workspace_id, provider, external_id) VALUES (app_ws(), 'slack', 'T-TWO');
COMMIT;
BEGIN; -- no workspace known yet
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM vault_connections; ASSERT n = 0; SELECT count(*) INTO n FROM channel_bindings; ASSERT n = 0; SELECT count(*) INTO n FROM workspaces; ASSERT n = 0;
  ASSERT (SELECT workspace_id FROM resolve_webhook(sha256('tokA'))) = '00000000-0000-0000-0000-00000000000a', 'a webhook cannot find its workspace';
  ASSERT NOT EXISTS (SELECT FROM resolve_webhook(sha256('nope')));
  ASSERT (SELECT workspace_id FROM resolve_channel('slack', 'T-ONE')) = '00000000-0000-0000-0000-00000000000a' AND (SELECT workspace_id FROM resolve_channel('slack', 'T-TWO')) = '00000000-0000-0000-0000-00000000000b', 'the house bot mixes two teams';
  ASSERT NOT EXISTS (SELECT FROM resolve_channel('discord', 'T-ONE'));
  RAISE NOTICE 'ok 7 a message finds its workspace, and a plain read finds nothing'; END $$;
SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT count(*) FROM memberships) = 2 AND (SELECT count(*) FROM workspaces) = 2; RAISE NOTICE 'ok 8 before a workspace is chosen, a person sees their own ones'; END $$;
COMMIT;
DO $$ BEGIN PERFORM count(*) FROM auth_sessions; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 9 ordinary work cannot read anyone''s sign-in'; END $$;
BEGIN; SET LOCAL app.workspace_id = '00000000-0000-0000-0000-00000000000c'; SET LOCAL app.user_id = :ANU;
DO $$ BEGIN INSERT INTO workspaces (id, slug, name, type, month_cap_usd, day_cap_usd, task_cap_usd, created_by) VALUES (app_ws(), 'a2', 'A', 'personal', 1, 1, 1, app_user_id()); RAISE EXCEPTION 'no';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'ok 10 two tabs that finish one sign-up make one workspace'; END $$;
COMMIT;

-- ==== a colleague in the same workspace
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
INSERT INTO user_byo_keys (workspace_id, user_id, provider, enc_api_key) VALUES (app_ws(), app_user_id(), 'openai', 'x');
INSERT INTO user_settings (workspace_id, user_id) VALUES (app_ws(), app_user_id());
INSERT INTO connection_helpers (workspace_id, connection_id) SELECT app_ws(), id FROM vault_connections;
INSERT INTO devices (workspace_id, user_id, kind, name, public_key) VALUES (app_ws(), app_user_id(), 'companion', 'Anu''s Mac', 'pk');
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key) VALUES (app_ws(), app_user_id(), 'needs_you', 'item://tasks/task/1', 'k1');
INSERT INTO helpers (workspace_id, owner_user_id, name, trade, job, short) VALUES (app_ws(), app_user_id(), 'Mine', 'web', 'j', 's'), (app_ws(), NULL, 'Scout', 'web', 'j', 's');
INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title) VALUES ('00000000-0000-0000-0000-0000000000e1', app_ws(), 'assistant', 'person', app_user_id(), 'private', 'Anu'),
  ('00000000-0000-0000-0000-0000000000e2', app_ws(), 'assistant', 'channel', app_user_id(), 'private', 'fundraising'), ('00000000-0000-0000-0000-0000000000e3', app_ws(), 'assistant', 'channel', app_user_id(), 'members', 'march-launch');
INSERT INTO agent_members VALUES (app_ws(), '00000000-0000-0000-0000-0000000000e3', :DEV);
INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, body_text, agent_id, updated_at) VALUES
  (app_ws(), 'item://docs/doc/1', 'docs', 'doc', 'Letter to the bank', 'money for the spring launch', '00000000-0000-0000-0000-0000000000e2', now()),
  (app_ws(), 'item://docs/doc/2', 'docs', 'doc', 'Venue comparison', 'the Glasshouse fits the launch', '00000000-0000-0000-0000-0000000000e3', now());
INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, external_id, state) VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), true, 'vm1', 'running');
DO $$ BEGIN ASSERT (SELECT count(*) FROM find_library('laun')) = 2, 'Anu cannot find their own'; ASSERT (SELECT title FROM find_library('venue')) = 'Venue comparison'; END $$;
COMMIT;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :DEV;
DO $$ DECLARE t TEXT; n INT; BEGIN
  FOREACH t IN ARRAY ARRAY['vault_connections', 'user_byo_keys', 'user_settings', 'devices', 'notifications', 'compute_hands', 'connection_helpers'] LOOP
    EXECUTE format('SELECT count(*) FROM %I', t) INTO n; ASSERT n = 0, 'a colleague reads ' || t; END LOOP;
  ASSERT (SELECT string_agg(name, ' ') FROM helpers) = 'Scout', 'a colleague sees a private helper';
  ASSERT (SELECT string_agg(title, ' ') FROM agents) = 'march-launch', 'a colleague sees a private channel';
  ASSERT (SELECT string_agg(title, ' ') FROM library_items) = 'Venue comparison', 'a colleague sees the title of a private file';
  ASSERT (SELECT string_agg(title, ' ') FROM find_library('launch')) = 'Venue comparison', 'search finds a private file';
  RAISE NOTICE 'ok 11 a colleague sees none of Anu''s private rows, files, channels or computers'; END $$;
INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key) VALUES (app_ws(), :ANU, 'ready', 'item://tasks/task/2', 'k2');
COMMIT;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
INSERT INTO item_shares (workspace_id, ref, with_kind, with_id) VALUES (app_ws(), 'item://docs/doc/1', 'person', :DEV); UPDATE user_byo_keys SET shared = true;
SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT count(*) FROM find_library('launch')) = 2 AND (SELECT count(*) FROM user_byo_keys) = 1; RAISE NOTICE 'ok 12 what Anu shares, a colleague sees'; END $$;
ROLLBACK;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU; UPDATE memberships SET role = 'guest' WHERE user_id = :DEV;
SET LOCAL app.user_id = :DEV; DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM agents) AND NOT EXISTS (SELECT FROM library_items), 'a guest sees a channel without the switch'; END $$;
SET LOCAL app.user_id = :ANU; UPDATE agents SET guests = true WHERE title = 'march-launch';
SET LOCAL app.user_id = :DEV; DO $$ BEGIN ASSERT (SELECT string_agg(title, ' ') FROM agents) = 'march-launch'; RAISE NOTICE 'ok 12b a guest sees a channel only while its switch is on'; END $$;
ROLLBACK;

-- ==== money
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE r UUID; r2 RECORD; s NUMERIC; h NUMERIC; BEGIN
  SELECT reservation_id INTO r FROM reserve_budget('j', 0.7); ASSERT r IS NOT NULL;
  SELECT * INTO r2 FROM reserve_budget('j', 0.7); ASSERT r2.reservation_id IS NULL AND r2.stopped_by = 'day', 'went over the limit';
  ASSERT settle_budget(r, 0.2, 1000, 'llm', 'p', 'use-1', '00000000-0000-0000-0000-0000000000e1', 'm'); ASSERT NOT settle_budget(r, 0.2, 1000, 'llm', 'p', 'use-1', '00000000-0000-0000-0000-0000000000e1', 'm');
  SELECT sum(spent_usd), sum(held_usd) INTO s, h FROM workspace_budgets; ASSERT s = 0.2 AND h = 0, format('spent %s held %s', s, h);
  ASSERT free_spent_today() = 0.2, 'the house does not know what free work costs'; RAISE NOTICE 'ok 13 money is held, and settled once'; END $$;
-- The process dies after the provider did the work and before it's written down. The work is done again under a new hold, with the same key.
DO $$ DECLARE r UUID; BEGIN
  SELECT reservation_id INTO r FROM reserve_budget('j', 0.5); ASSERT NOT settle_budget(r, 0.2, 1000, 'llm', 'p', 'use-1', '00000000-0000-0000-0000-0000000000e1', 'm'), 'counted twice';
  ASSERT (SELECT count(*) FROM usage_ledger) = 1 AND (SELECT sum(cost_usd) FROM usage_ledger) = (SELECT sum(spent_usd) FROM workspace_budgets) AND (SELECT sum(held_usd) FROM workspace_budgets) = 0;
  RAISE NOTICE 'ok 14 one use is one line in the ledger, and the ledger and the limits agree'; END $$;
DO $$ BEGIN UPDATE workspace_budgets SET spent_usd = 0; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 15 nothing writes money around the functions'; END $$;
COMMIT;
-- A hold runs out after 15 minutes. Work that goes on keeps it, and work that died gives it back.
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE r UUID; BEGIN SELECT reservation_id INTO r FROM reserve_budget('long', 0.6); PERFORM set_config('test.long', r::text, false); END $$; COMMIT;
RESET ROLE; UPDATE budget_reservations SET expires_at = now() - interval '1 second' WHERE job_id = 'long'; SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE r UUID := current_setting('test.long')::uuid; BEGIN
  ASSERT extend_budget(r), 'a long job cannot keep its hold'; ASSERT (SELECT stopped_by FROM reserve_budget('other', 0.5)) = 'day', 'someone else spends the money of work that still runs'; END $$; COMMIT;
RESET ROLE; UPDATE budget_reservations SET expires_at = now() - interval '1 second' WHERE job_id = 'long'; SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE r UUID := current_setting('test.long')::uuid; o UUID; BEGIN
  SELECT reservation_id INTO o FROM reserve_budget('other', 0.5); ASSERT o IS NOT NULL, 'a hold that ran out still blocks'; ASSERT NOT extend_budget(r);
  ASSERT settle_budget(r, 0.1, 60000, 'sandbox_t2', 'zeish', 'use-2', '00000000-0000-0000-0000-0000000000e1'); PERFORM release_budget(o);
  ASSERT (SELECT sum(spent_usd) FROM workspace_budgets) = 0.3 AND (SELECT sum(held_usd) FROM workspace_budgets) = 0, 'late settling loses count';
  RAISE NOTICE 'ok 16 a hold lasts 15 minutes, longer work keeps it, and what comes late still counts'; END $$; COMMIT;
-- The month turns while a large hold of last month is still open.
RESET ROLE;
INSERT INTO workspace_budgets VALUES (:A, (date_trunc('month', now()) - interval '1 day')::date, :ANU, 0.9, 5);
INSERT INTO budget_reservations (workspace_id, person_id, day, job_id, reserved_usd, status, expires_at) VALUES (:A, :ANU, (date_trunc('month', now()) - interval '1 day')::date, 'old', 5, 'held', now() - interval '1 minute');
SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE r UUID; BEGIN
  SELECT reservation_id INTO r FROM reserve_budget('new', 0.1); ASSERT r IS NOT NULL, 'last month blocks this one'; PERFORM release_budget(r);
  ASSERT (SELECT held_usd FROM workspace_budgets WHERE spent_usd = 0.9) = 0 AND (SELECT min(held_usd) FROM workspace_budgets) = 0, 'the old hold was freed from the wrong month';
  RAISE NOTICE 'ok 17 the month turns with a hold still open, and nobody has to make a row for the new one'; END $$; COMMIT;
-- B: $5 a day, $20 a month, $2 a task.
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
DO $$ DECLARE r UUID; BEGIN
  FOR i IN 1..2 LOOP SELECT reservation_id INTO r FROM reserve_budget('j' || i, 1, 'task-1'); ASSERT r IS NOT NULL; PERFORM settle_budget(r, 1, 1, 'llm', 'p', 'b' || i, '00000000-0000-0000-0000-0000000000e9', 'm'); END LOOP;
  ASSERT (SELECT stopped_by FROM reserve_budget('j3', 0.01, 'task-1')) = 'task'; ASSERT (SELECT reservation_id FROM reserve_budget('j4', 0.01, 'task-1', 5)) IS NOT NULL, 'a task''s own higher limit is ignored';
  SELECT reservation_id INTO r FROM reserve_budget('j5', 2.89); PERFORM settle_budget(r, 2.89, 1, 'llm', 'p', 'b5', '00000000-0000-0000-0000-0000000000e9', 'm');
  ASSERT (SELECT stopped_by FROM reserve_budget('j6', 0.2)) = 'day', 'the limit of the day is not kept';
  ASSERT (SELECT task_id FROM usage_ledger WHERE dedupe_key = 'b1') = 'task-1' AND (SELECT sum(cost_usd) FROM usage_ledger WHERE task_id = 'task-1') = 2; END $$; COMMIT;
RESET ROLE; UPDATE workspace_budgets SET day = day - 1 WHERE workspace_id = :B; UPDATE budget_reservations SET day = day - 1 WHERE workspace_id = :B; SET ROLE app_rw;   -- a night goes by
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT reservation_id FROM reserve_budget('j7', 0.2)) IS NOT NULL, 'yesterday counts today'; RAISE NOTICE 'ok 18 the limits of a task and of a day hold, and the next day is free again'; END $$; COMMIT;
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :BEN;
UPDATE memberships SET month_cap_usd = 0.5 WHERE user_id = :BEN; UPDATE workspaces SET month_cap_usd = 1 + (SELECT COALESCE(sum(b.spent_usd + b.held_usd), 0) FROM workspace_budgets b WHERE b.day >= date_trunc('month', now() AT TIME ZONE 'UTC')::date AND b.day < (now() AT TIME ZONE 'UTC')::date);
DO $$ BEGIN ASSERT (SELECT reservation_id FROM reserve_budget('k', 0.4)) IS NOT NULL; ASSERT (SELECT stopped_by FROM reserve_budget('k', 0.2)) = 'person', 'one person can use up everyone''s month'; END $$;
SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT stopped_by FROM reserve_budget('k', 0.5)) = 'month'; RAISE NOTICE 'ok 19 a person''s own limit holds, and so does the month''s'; END $$;
UPDATE workspaces SET stopped_at = now(), stop_reason = 'x'; DO $$ BEGIN ASSERT (SELECT stopped_by FROM reserve_budget('k', 0)) = 'workspace_stopped'; RAISE NOTICE 'ok 20 in a stopped workspace nothing runs'; END $$;
ROLLBACK;
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :BEN;
UPDATE workspaces SET monthly_private_messages = 3, storage_bytes = 100;
DO $$ BEGIN
  FOR i IN 1..3 LOOP ASSERT (SELECT ok FROM take_units('private_messages')); END LOOP; ASSERT NOT (SELECT ok FROM take_units('private_messages')), 'nothing counts the messages';
  PERFORM take_units('private_messages', -1); ASSERT (SELECT ok AND left_over = 0 FROM take_units('private_messages'));
  ASSERT (SELECT ok FROM take_units('computer_ms', 7000000)); ASSERT (SELECT NOT ok AND left_over = 200000 FROM take_units('computer_ms', 600000)), 'two machines got the last minutes';
  ASSERT (SELECT ok FROM take_units('storage_bytes', 80)); ASSERT NOT (SELECT ok FROM take_units('storage_bytes', 21)); ASSERT (SELECT ok AND left_over = 0 FROM take_units('made_apps', 3)); ASSERT NOT (SELECT ok FROM take_units('made_apps')), 'a fourth app on Free'; END $$;
SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT ok FROM take_units('private_messages')), 'one person uses up another''s messages'; ASSERT (SELECT left_over FROM take_units('storage_bytes', -50)) = 70, 'storage is shared'; END $$;
UPDATE workspaces SET computer_stop_ms = 7500000;
DO $$ BEGIN ASSERT (SELECT NOT ok AND left_over = 500000 FROM take_units('computer_ms', 600000)) AND (SELECT ok AND left_over = 0 FROM take_units('computer_ms', 500000)), 'the workspace''s own stop is not kept'; END $$;
UPDATE workspaces SET monthly_private_messages = NULL;
DO $$ BEGIN ASSERT (SELECT ok AND left_over IS NULL FROM take_units('private_messages', 1000)); RAISE NOTICE 'ok 21 messages, minutes, storage and made apps are counted, and stop at the plan''s limit or at the workspace''s own'; END $$;
ROLLBACK;

-- ==== the log
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ BEGIN FOR i IN 1..20 LOOP PERFORM append_audit('person', 'u', NULL, 'did ' || i, NULL, NULL, '{}'); END LOOP; ASSERT (SELECT count(*) FROM check_audit()) = 0, 'the chain is broken'; ASSERT (SELECT max(seq) FROM audit_log) = 20; RAISE NOTICE 'ok 22 the chain of the log links up'; END $$;
DO $$ DECLARE a audit_log; b audit_log; BEGIN SELECT * INTO a FROM audit_log WHERE seq = 1; b := a; a.target := 'X'; b.approval_id := 'X'; ASSERT audit_hash(a) <> audit_hash(b), 'two different lines have one hash'; END $$;
DO $$ BEGIN UPDATE audit_log SET action = 'z'; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN DELETE FROM audit_log; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 23 the app can neither change nor remove a line'; END $$;
COMMIT;
RESET ROLE;
BEGIN; SET LOCAL app.workspace_id = :A;                 -- someone with every right on the database. What was kept elsewhere: line 20 and its hash
SELECT this_hash AS kept FROM audit_log WHERE workspace_id = :A AND seq = 20 \gset
SAVEPOINT s; UPDATE audit_log SET action = 'nothing' WHERE workspace_id = :A AND seq = 7; DO $$ BEGIN ASSERT (SELECT string_agg(bad_seq || ' ' || what, ',') FROM check_audit()) = '7 changed'; END $$; ROLLBACK TO s;
DELETE FROM audit_log WHERE workspace_id = :A AND seq = 7; DO $$ BEGIN ASSERT (SELECT bad_seq FROM check_audit()) = 8; END $$; ROLLBACK TO s;
DELETE FROM audit_log WHERE workspace_id = :A AND seq > 10; SELECT set_config('test.kept', :'kept', true) \g /dev/null
DO $$ BEGIN ASSERT (SELECT count(*) FROM check_audit()) = 0, 'what is left links up by itself, which is why the end is kept elsewhere';
  ASSERT (SELECT count(*) FROM check_audit(20, current_setting('test.kept')::bytea)) = 1, 'a cut end is not noticed';
  FOR i IN 1..10 LOOP PERFORM append_audit('person', 'u', NULL, 'made up', NULL, NULL, '{}'); END LOOP; ASSERT (SELECT count(*) FROM check_audit(20, current_setting('test.kept')::bytea)) = 1, 'a new end in place of the cut one is not noticed';
  RAISE NOTICE 'ok 24 a changed line, a missing line and a cut end are all noticed'; END $$; ROLLBACK;
BEGIN; SET LOCAL app.workspace_id = :A; UPDATE audit_log SET at = now() - interval '40 days' WHERE workspace_id = :A AND seq <= 12;
INSERT INTO retention_rules (workspace_id, of_what, keep_days) VALUES (:A, 'log', 30), (:A, 'chats', 1);
DO $$ BEGIN ASSERT trim_audit() = 12; ASSERT (SELECT min(seq) FROM audit_log WHERE workspace_id = app_ws()) = 13 AND (SELECT count(*) FROM check_audit()) = 0;
  ASSERT append_audit('system', 's', NULL, 'on', NULL, NULL, '{}') = 21; RAISE NOTICE 'ok 25 old lines go by the age rule, and the check starts at the oldest one left'; END $$; ROLLBACK;

-- ==== the catalogue, domains, codes
SET ROLE app_rw;
DO $$ BEGIN INSERT INTO marketplace_items (id, kind, name, line, visibility) VALUES ('x', 'skill', 'X', 'x', 'public'); RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok 26 the app cannot add to the catalogue'; END $$;
SET ROLE app_catalog;
INSERT INTO marketplace_items (id, kind, name, line, visibility, owner_workspace_id, latest_version) VALUES ('a/pack', 'plugin', 'Pack', 'x', 'public', :A, '1'), ('a/own', 'skill', 'Own', 'x', 'org_only', :A, NULL);
INSERT INTO marketplace_versions (item_id, version, r2_bundle_key, bundle_sha256, scan_status, read_at) VALUES ('a/pack', '1', 'k', 'h', 'passed', now()), ('a/pack', '2', 'k', 'h', 'passed', NULL), ('a/pack', '3', 'k', 'h', 'flagged', now());
SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
DO $$ BEGIN ASSERT (SELECT string_agg(id, ' ') FROM marketplace_items) = 'a/pack' AND (SELECT string_agg(version, ' ') FROM marketplace_versions) = '1'; RAISE NOTICE 'ok 27 strangers see only versions that were scanned and read'; END $$;
INSERT INTO verified_domains (workspace_id, domain, dns_token) VALUES (app_ws(), 'bigco.test', 't'); INSERT INTO sso_connections (workspace_id, kind, issuer, config_json) VALUES (app_ws(), 'oidc', 'i', '{}');
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM resolve_sso('bigco.test')), 'an unproved domain decides a sign-in'; END $$; COMMIT;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
INSERT INTO verified_domains (workspace_id, domain, dns_token) VALUES (app_ws(), 'bigco.test', 't2'); UPDATE verified_domains SET verified_at = now(); INSERT INTO sso_connections (workspace_id, kind, issuer, config_json) VALUES (app_ws(), 'oidc', 'i', '{}');
DO $$ BEGIN ASSERT (SELECT workspace_id FROM resolve_sso('BigCo.test')) = app_ws(); RAISE NOTICE 'ok 28 someone who only names a domain blocks nobody, and the one who proved it gets it'; END $$; COMMIT;
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
DO $$ BEGIN UPDATE verified_domains SET verified_at = now(); RAISE EXCEPTION 'two owners of one domain'; EXCEPTION WHEN unique_violation THEN NULL; END $$;
INSERT INTO one_time_codes (code_hash, workspace_id, user_id, for_what) VALUES (sha256('123'), app_ws(), app_user_id(), 'link:telegram'); COMMIT;
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM use_code(sha256('123'), 'link:slack')); ASSERT (SELECT user_id FROM use_code(sha256('123'), 'link:telegram')) = '00000000-0000-0000-0000-0000000000a2'; ASSERT NOT EXISTS (SELECT FROM use_code(sha256('123'), 'link:telegram')); RAISE NOTICE 'ok 29 a code works once, for what it was made for'; END $$;

-- ==== computers
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
INSERT INTO compute_hands (workspace_id, kind, provider, person_id, run_id, state) VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), 'run-1', 'starting'), (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), 'run-2', 'starting'), (app_ws(), 'browser_t2', 'kernel', app_user_id(), 'run-2', 'starting');
INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, state) VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), true, 'starting');
DO $$ BEGIN INSERT INTO compute_hands (workspace_id, kind, provider, person_id, run_id, state) VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), 'run-1', 'starting'); RAISE EXCEPTION 'one run, two machines'; EXCEPTION WHEN unique_violation THEN NULL; END $$;
DO $$ BEGIN INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, state) VALUES (app_ws(), 'sandbox_t2', 'zeish', app_user_id(), true, 'starting'); RAISE EXCEPTION 'two kept computers'; EXCEPTION WHEN unique_violation THEN NULL; END $$;
DO $$ BEGIN UPDATE compute_hands SET state = 'running' WHERE run_id = 'run-1'; RAISE EXCEPTION 'running without an address'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'ok 30 each run has its own machine, each member one kept computer, and none runs without an address'; END $$;
COMMIT;

-- ==== what strangers reach
BEGIN; SET LOCAL app.workspace_id = :B; SET LOCAL app.user_id = :DEV;
INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, title) VALUES ('00000000-0000-0000-0000-0000000000f1', app_ws(), 'assistant', 'person', app_user_id(), 'Dev');
INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, agent_id, updated_at) VALUES (app_ws(), 'item://apps/site/1', 'apps', 'site', 'Sign-up', '00000000-0000-0000-0000-0000000000f1', now());
INSERT INTO published_sites (slug, workspace_id, agent_id, artifact_id, version, version_hash, r2_manifest_key, visibility, approved_at, approval_id, custom_domain) VALUES ('party', app_ws(), '00000000-0000-0000-0000-0000000000f1', 'art-b', 1, 'h', 'k', 'public', now(), 'ap', 'party.test');
INSERT INTO item_shares (workspace_id, ref, with_kind, token_hash) VALUES (app_ws(), 'item://apps/site/1', 'link', sha256('link')); COMMIT;
DO $$ BEGIN ASSERT (SELECT artifact_id FROM resolve_site('party')) = 'art-b' AND (SELECT ref FROM resolve_share(sha256('link'))) = 'item://apps/site/1'; ASSERT NOT EXISTS (SELECT FROM resolve_site(NULL, 'party.test')), 'a domain works before it was proved'; END $$;
INSERT INTO reports (kind, about) VALUES ('site', 'party');
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM reports), 'a stranger reads the reports'; END $$;
RESET ROLE; UPDATE published_sites SET taken_down_at = now() WHERE slug = 'party';
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM resolve_site('party')), 'a page that was taken down still opens'; END $$; UPDATE published_sites SET slug = 'gone', taken_down_at = NULL WHERE slug = 'party';
DO $$ BEGIN ASSERT NOT EXISTS (SELECT FROM resolve_site('party')); RAISE NOTICE 'ok 31 a visitor finds a page by its name, can report it, and a page that was taken down is gone'; END $$;

-- ==== leaving and deleting
DO $$ DECLARE bad TEXT; BEGIN
  SELECT string_agg(conrelid::regclass || ' to ' || confrelid::regclass, ', ') INTO bad FROM pg_constraint WHERE contype = 'f' AND confdeltype IN ('a', 'r') AND conrelid <> 'audit_log'::regclass;
  ASSERT bad IS NULL, 'these would stop a deletion: ' || bad; RAISE NOTICE 'ok 32 no table stands in the way of a deletion, except the log on purpose'; END $$;
-- One row in every table of A, so that a new table without one makes this fail.
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ DECLARE ws UUID := app_ws(); me UUID := app_user_id(); ch UUID := '00000000-0000-0000-0000-0000000000e3'; BEGIN
  INSERT INTO invitations (workspace_id, email, role, token_hash, invited_by) VALUES (ws, 'new@x.test', 'member', sha256('inv'), me);
  INSERT INTO channel_helpers SELECT ws, ch, id, me FROM helpers WHERE workspace_id = ws AND name = 'Scout';
  INSERT INTO mcp_servers (workspace_id, name, url, auth, added_by) VALUES (ws, 'H', 'https://h.test', 'oauth', me);
  INSERT INTO api_keys (workspace_id, principal_type, principal_id, name, key_hash, last_four, scopes, created_by) VALUES (ws, 'person', '00000000-0000-0000-0000-0000000000a2', 'k', sha256('key'), 'abcd', '{}', '00000000-0000-0000-0000-0000000000a2');
  INSERT INTO plugin_installs (workspace_id, item_id, version, bundle_sha256, source, granted_permissions, approved_by, approval_id) VALUES (ws, 'i', '1', 'h', 'catalog', '{}', '00000000-0000-0000-0000-0000000000a2', 'ap');
  INSERT INTO workspace_blocks (workspace_id, block_id, version, changed_by) VALUES (ws, 'b', '1', '00000000-0000-0000-0000-0000000000a2');
  INSERT INTO bases (id, workspace_id, name, owner_user_id, visibility) VALUES ('00000000-0000-0000-0000-0000000000ba', ws, 'Customers', '00000000-0000-0000-0000-0000000000a2', 'workspace');
  INSERT INTO base_access VALUES (ws, '00000000-0000-0000-0000-0000000000ba', 'person', me, 'read');
  INSERT INTO item_links VALUES (ws, 'item://docs/doc/2', 'item://docs/doc/1', 'made_from', NULL); INSERT INTO item_shares (workspace_id, ref, with_kind, with_id) VALUES (ws, 'item://docs/doc/2', 'person', '00000000-0000-0000-0000-0000000000a2');
  INSERT INTO published_sites (slug, workspace_id, agent_id, artifact_id, version, version_hash, r2_manifest_key, approved_by, approved_at, approval_id) VALUES ('sign-up', ws, ch, 'art', 1, 'h', 'k', '00000000-0000-0000-0000-0000000000a2', now(), 'ap');
  INSERT INTO reports (kind, workspace_id, person_id, about) VALUES ('answer', ws, me, 'm'); INSERT INTO computer_copies (workspace_id, person_id, name, snapshot_id) VALUES (ws, me, 'copy', 's'); INSERT INTO repo_setups (workspace_id, repo) VALUES (ws, 'l/w');
  INSERT INTO channel_identities VALUES (ws, '00000000-0000-0000-0000-00000000cb01', 'tg', '00000000-0000-0000-0000-0000000000a2', now()); INSERT INTO inbound_messages (workspace_id, binding_id, external_message_id) VALUES (ws, '00000000-0000-0000-0000-00000000cb01', 'm1');
  INSERT INTO one_time_codes (code_hash, workspace_id, user_id, for_what) VALUES (sha256('9'), ws, me, 'pair:companion'); INSERT INTO idempotency_keys (workspace_id, user_id, key, request_hash) VALUES (ws, me, 'k', 'h'); INSERT INTO subscriptions (workspace_id, provider, external_id, status) VALUES (ws, 'stripe', 'sub', 'active');
  PERFORM take_units('private_messages'); INSERT INTO directory_links (workspace_id, token_hash) VALUES (ws, sha256('d')); INSERT INTO retention_rules (workspace_id, of_what, keep_days, set_by) VALUES (ws, 'log', 30, me); INSERT INTO legal_holds (workspace_id, name, people, set_by) VALUES (ws, 'Dispute', ARRAY[me], me);  INSERT INTO siem_targets (workspace_id, name, url) VALUES (ws, 's', 'https://s.test'); INSERT INTO data_jobs (workspace_id, person_id, kind, of_what) VALUES (ws, me, 'export', 'mine');
  INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token) VALUES (ws, '00000000-0000-0000-0000-0000000000a2', 'private', 'gmail', 'd', 'd', 'secret'), (ws, '00000000-0000-0000-0000-0000000000a2', 'workspace', 'slack', 'd', 'd', 'secret');
END $$; COMMIT;
INSERT INTO deletion_jobs (id, workspace_id, asked_by) VALUES ('00000000-0000-0000-0000-00000000de01', :A, :ANU);
CREATE FUNCTION pg_temp.rows_of(ws UUID) RETURNS TABLE (t TEXT, n BIGINT) LANGUAGE plpgsql AS $$ BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND c.relname <> 'deletion_jobs' ORDER BY 1 LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE workspace_id = $1', t) INTO n USING ws; RETURN NEXT; END LOOP; END $$;
DO $$ DECLARE bad TEXT; BEGIN SELECT string_agg(t, ' ') INTO bad FROM pg_temp.rows_of('00000000-0000-0000-0000-00000000000a') WHERE n = 0; ASSERT bad IS NULL, 'put a row in these, or their deletion is never tried: ' || bad; END $$;

-- Dev leaves A. Their shared base goes to Anu, and every door of theirs shuts.
SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :DEV;
DO $$ BEGIN PERFORM remove_member('00000000-0000-0000-0000-0000000000a1', app_user_id()); RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SET LOCAL app.user_id = :ANU;
DO $$ BEGIN PERFORM remove_member(app_user_id(), '00000000-0000-0000-0000-0000000000a2'); RAISE EXCEPTION 'gone'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM = 'pick a new owner first', SQLERRM; END $$;
DO $$ BEGIN DELETE FROM memberships; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT remove_member(:DEV, :ANU) \g /dev/null
SELECT remove_member(:DEV, :ANU) \g /dev/null
COMMIT; RESET ROLE;
DO $$ DECLARE a UUID := '00000000-0000-0000-0000-00000000000a'; d UUID := '00000000-0000-0000-0000-0000000000a2'; BEGIN
  ASSERT NOT EXISTS (SELECT FROM memberships WHERE workspace_id = a AND user_id = d) AND NOT EXISTS (SELECT FROM channel_identities WHERE workspace_id = a AND user_id = d) AND NOT EXISTS (SELECT FROM resolve_api_key(sha256('key')));
  ASSERT (SELECT owner_user_id FROM bases WHERE workspace_id = a) = '00000000-0000-0000-0000-0000000000a1', 'a shared base went with the one who left';
  ASSERT (SELECT string_agg(status || length(enc_access_token), ' ') FROM vault_connections WHERE workspace_id = a AND owner_user_id = d) = 'off0', 'a leaver''s sign-in still works';
  ASSERT EXISTS (SELECT FROM memberships WHERE workspace_id <> a AND user_id = d); RAISE NOTICE 'ok 33 someone who leaves has no door left, and what they shared stays'; END $$;

-- A goes.
SET ROLE app_rw;
BEGIN; SET LOCAL app.workspace_id = :A; SET LOCAL app.user_id = :ANU;
DO $$ BEGIN DELETE FROM workspaces; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN PERFORM delete_workspace('00000000-0000-0000-0000-00000000de01'); RAISE EXCEPTION 'gone'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM LIKE 'the other stores go first%', SQLERRM; END $$;
DO $$ BEGIN ASSERT (SELECT string_agg(DISTINCT part || ':' || kind, ' ' ORDER BY part || ':' || kind) FROM deletion_parts('00000000-0000-0000-0000-00000000de01')) = 'actors:agent actors:appdb actors:base actors:room computers:copy computers:sandbox_t2 sites:site'; END $$;
UPDATE deletion_jobs SET parts_done = '{sites,computers,actors,files,search}';
DO $$ BEGIN PERFORM delete_workspace('00000000-0000-0000-0000-00000000de01'); RAISE EXCEPTION 'gone'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM LIKE 'a legal hold%', SQLERRM; END $$;
UPDATE legal_holds SET ended_at = now();
SELECT delete_workspace('00000000-0000-0000-0000-00000000de01') \g /dev/null
COMMIT; RESET ROLE;
DO $$ DECLARE bad TEXT; BEGIN
  SELECT string_agg(t, ' ') INTO bad FROM pg_temp.rows_of('00000000-0000-0000-0000-00000000000a') WHERE n > 0; ASSERT bad IS NULL, 'still there: ' || bad; ASSERT NOT EXISTS (SELECT FROM workspaces WHERE slug = 'a');
  ASSERT (SELECT string_agg(id, ' ') FROM marketplace_items) = 'a/pack', 'what others installed went too'; ASSERT (SELECT 'postgres' = ANY (parts_done) AND proof_json ? 'postgres' FROM deletion_jobs);
  ASSERT (SELECT count(*) FROM memberships) = 2; RAISE NOTICE 'ok 34 a workspace is deleted in order, a legal hold stops it, and no table keeps a row of it'; END $$;

-- Ben deletes their account. B's rows stay, without the name.
INSERT INTO usage_ledger (workspace_id, person_id, day, agent_id, kind, provider, model, units, dedupe_key) VALUES (:B, :BEN, '2027-01-01', gen_random_uuid(), 'llm', 'p', 'm', 1, 'ben'); INSERT INTO workspace_budgets VALUES (:B, '2026-12-01', :BEN, 0.7, 0), (:B, '2026-12-01', '00000000-0000-0000-0000-000000000000', 0.1, 0);
INSERT INTO workspace_blocks (workspace_id, block_id, version, changed_by) VALUES (:B, 'b', '1', :BEN); INSERT INTO agents (workspace_id, product_id, owner_kind, owner_id, visibility, title) VALUES (:B, 'assistant', 'person', :BEN, 'private', 'Ben'); INSERT INTO auth_sessions (user_id, token, expires_at) VALUES (:BEN, 't', now());
INSERT INTO deletion_jobs (id, person_id, asked_by, parts_done) VALUES ('00000000-0000-0000-0000-00000000de02', :BEN, :BEN, '{sites,computers,actors,files,search}');
SET ROLE app_rw;
DO $$ BEGIN DELETE FROM users; RAISE EXCEPTION 'no'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
BEGIN; SET LOCAL app.user_id = :BEN;
DO $$ BEGIN PERFORM delete_person('00000000-0000-0000-0000-00000000de02'); RAISE EXCEPTION 'gone'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM = 'they are still in a workspace', SQLERRM; END $$;
SET LOCAL app.workspace_id = :B; SELECT remove_member(:BEN, :DEV) \g /dev/null
INSERT INTO legal_holds (workspace_id, name, people) VALUES (app_ws(), 'Dispute', ARRAY[app_user_id()]);
DO $$ BEGIN PERFORM delete_person('00000000-0000-0000-0000-00000000de02'); RAISE EXCEPTION 'gone'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM LIKE 'a legal hold%', SQLERRM; END $$;
UPDATE legal_holds SET ended_at = now();
SELECT delete_person('00000000-0000-0000-0000-00000000de02') \g /dev/null
COMMIT; RESET ROLE;
DO $$ BEGIN ASSERT (SELECT count(*) FROM users) = 2 AND (SELECT count(*) FROM auth_sessions) = 0 AND NOT EXISTS (SELECT FROM agents WHERE title = 'Ben');
  ASSERT (SELECT person_id IS NULL FROM usage_ledger WHERE dedupe_key = 'ben') AND (SELECT changed_by IS NULL FROM workspace_blocks), 'the workspace''s own rows went too, or still name them'; ASSERT (SELECT spent_usd FROM workspace_budgets WHERE day = '2026-12-01') = 0.8, 'the month''s sum changed';
  RAISE NOTICE 'ok 35 a deleted person is gone, and the workspace keeps its rows and sums without their name'; END $$;
