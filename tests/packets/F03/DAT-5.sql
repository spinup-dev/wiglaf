-- DAT-5: the last release's app (written against 0001_init.sql) still runs cleanly on the new schema.
-- Uses ONLY columns, tables, and functions from 0001_init.sql (never mentions 0002_company.sql additions).
\set QUIET 1
SET client_min_messages = notice;

DO $$
DECLARE
  u UUID := uuidv7();
  ws UUID := uuidv7();
  ch UUID := uuidv7();
  bd UUID := uuidv7();
  res UUID;
  slug_val TEXT := 'rel-' || replace(ws::text, '-', '');
  mail_val TEXT := 'rel-' || replace(u::text, '-', '') || '@x.test';
  got_instructions TEXT;
  got_plan TEXT;
BEGIN
  -- Sign up a user as the 0001 app does
  SET LOCAL ROLE app_auth;
  INSERT INTO users (id, email, display_name) VALUES (u, mail_val, 'Release User');

  -- Ordinary workspace work using ONLY 0001_init.sql column lists
  SET LOCAL ROLE app_rw;
  PERFORM set_config('app.workspace_id', ws::text, true);
  PERFORM set_config('app.user_id', u::text, true);

  INSERT INTO workspaces (id, slug, name, type, instructions, month_cap_usd, day_cap_usd, task_cap_usd, created_by)
    VALUES (ws, slug_val, 'Release WS', 'personal', 'be concise', 20, 5, 2, u);
  INSERT INTO memberships (workspace_id, user_id, role) VALUES (ws, u, 'owner');
  INSERT INTO user_settings (workspace_id, user_id, language, time_zone) VALUES (ws, u, 'en', 'UTC');
  INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title)
    VALUES (ch, ws, 'assistant', 'person', u, 'private', 'Main');
  INSERT INTO vault_connections (workspace_id, owner_user_id, provider, account_label, external_account_id, enc_access_token)
    VALUES (ws, u, 'gmail', mail_val, 'ext-' || u::text, '\x01');
  INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, body_text, agent_id, updated_at)
    VALUES (ws, 'item://docs/doc/rel1', 'docs', 'doc', 'Release Note', 'backward compatibility check', ch, now());
  INSERT INTO channel_bindings (id, workspace_id, provider, url_token_hash, enc_credentials, created_by)
    VALUES (bd, ws, 'telegram', sha256(convert_to('tok-' || ws::text, 'UTF8')), '\x01', u);

  -- Read back 0001 columns
  SELECT instructions, plan INTO got_instructions, got_plan FROM workspaces WHERE id = ws;
  ASSERT got_instructions = 'be concise' AND got_plan = 'free', 'unexpected 0001 workspace columns';

  -- Call 0001 SQL functions
  SELECT reservation_id INTO res FROM reserve_budget('rel-job', 0.5);
  ASSERT res IS NOT NULL, 'reserve_budget failed on new schema';
  ASSERT settle_budget(res, 0.25, 500, 'llm', 'p', 'rel-dedupe-1', ch, 'm'), 'settle_budget failed';
  ASSERT (SELECT ok FROM take_units('private_messages', 1)), 'take_units failed';
  ASSERT append_audit('person', u::text, u, 'rel.check', NULL, NULL, '{}') = 1, 'append_audit failed';
  ASSERT (SELECT count(*) FROM check_audit()) = 0, 'check_audit failed';
  ASSERT (SELECT count(*) FROM find_library('compatibility')) = 1, 'find_library failed';
  ASSERT (SELECT workspace_id FROM resolve_webhook(sha256(convert_to('tok-' || ws::text, 'UTF8')))) = ws, 'resolve_webhook failed';

  RAISE NOTICE 'ok DAT-5 last release workload passed on current schema';
END $$;
