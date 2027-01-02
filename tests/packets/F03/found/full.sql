-- One row in every table that has a workspace_id, for the workspace and the person that the door was opened for.
-- Everything that has to be unique is made from the workspace's id, so it runs once in each workspace.
DO $$
DECLARE
  ws UUID := app_ws();
  me UUID := app_user_id();
  mark TEXT := app_ws()::text;
  room UUID := uuidv7();
  base UUID := uuidv7();
  bind UUID := uuidv7();
  hold UUID;
BEGIN
  INSERT INTO invitations (workspace_id, email, role, token_hash, invited_by) VALUES (ws, 'inv@x.test', 'member', sha256(convert_to('inv' || mark, 'UTF8')), me);
  INSERT INTO agents (id, workspace_id, product_id, owner_kind, owner_id, visibility, title) VALUES (room, ws, 'assistant', 'channel', me, 'members', mark);
  INSERT INTO agent_members VALUES (ws, room, me);
  INSERT INTO helpers (workspace_id, name, trade, job, short) VALUES (ws, mark, 'web', 'j', 's');
  INSERT INTO channel_helpers SELECT ws, room, id, me FROM helpers;
  INSERT INTO user_settings (workspace_id, user_id) VALUES (ws, me);
  INSERT INTO mcp_servers (workspace_id, name, url, auth, added_by) VALUES (ws, mark, 'https://m.test', 'oauth', me);
  INSERT INTO vault_connections (workspace_id, owner_user_id, visibility, provider, account_label, external_account_id, enc_access_token) VALUES (ws, me, 'workspace', 'gmail', mark, '1', '\x01');
  INSERT INTO connection_helpers (workspace_id, connection_id) SELECT ws, id FROM vault_connections;
  INSERT INTO user_byo_keys (workspace_id, user_id, shared, provider, enc_api_key) VALUES (ws, me, true, 'openai', '\x01');
  INSERT INTO api_keys (workspace_id, principal_type, principal_id, name, key_hash, last_four, scopes, created_by) VALUES (ws, 'person', me, mark, sha256(convert_to('key' || mark, 'UTF8')), '1234', '{}', me);
  INSERT INTO plugin_installs (workspace_id, item_id, version, bundle_sha256, source, granted_permissions, approved_by, approval_id) VALUES (ws, 'i', '1', 'h', 'catalog', '{}', me, 'ap');
  INSERT INTO workspace_blocks (workspace_id, block_id, version, changed_by) VALUES (ws, 'docs', '1', me);
  INSERT INTO bases (id, workspace_id, name, owner_user_id, visibility) VALUES (base, ws, mark, me, 'workspace');
  INSERT INTO base_access VALUES (ws, base, 'person', me, 'read');
  INSERT INTO library_items (workspace_id, ref, block_id, item_type, title, agent_id, updated_at) VALUES (ws, 'item://docs/doc/1', 'docs', 'doc', mark, room, now());
  INSERT INTO item_links VALUES (ws, 'item://docs/doc/1', 'item://docs/doc/2', 'made_from', NULL);
  INSERT INTO item_shares (workspace_id, ref, with_kind, with_id) VALUES (ws, 'item://docs/doc/1', 'person', me);
  INSERT INTO published_sites (slug, workspace_id, agent_id, artifact_id, version, version_hash, r2_manifest_key, approved_by, approved_at, approval_id) VALUES ('site-' || mark, ws, room, 'art', 1, 'h', 'k', me, now(), 'ap');
  INSERT INTO reports (kind, workspace_id, person_id, about) VALUES ('answer', ws, me, mark);
  INSERT INTO compute_hands (workspace_id, kind, provider, person_id, kept, external_id, state) VALUES (ws, 'sandbox_t2', 'zeish', me, true, 'vm-' || mark, 'running');
  INSERT INTO computer_copies (workspace_id, person_id, name, snapshot_id) VALUES (ws, me, mark, 's');
  INSERT INTO repo_setups (workspace_id, repo) VALUES (ws, 'l/w');
  INSERT INTO devices (workspace_id, user_id, kind, name, public_key) VALUES (ws, me, 'companion', mark, '\x01');
  INSERT INTO channel_bindings (id, workspace_id, provider, url_token_hash, enc_credentials, created_by) VALUES (bind, ws, 'telegram', sha256(convert_to('bot' || mark, 'UTF8')), '\x01', me);
  INSERT INTO channel_identities VALUES (ws, bind, 'tg1', me, now());
  INSERT INTO inbound_messages (workspace_id, binding_id, external_message_id) VALUES (ws, bind, 'm1');
  INSERT INTO one_time_codes (code_hash, workspace_id, user_id, for_what) VALUES (sha256(convert_to('code' || mark, 'UTF8')), ws, me, 'pair:companion');
  INSERT INTO notifications (workspace_id, user_id, reason, ref, dedupe_key) VALUES (ws, me, 'ready', 'item://docs/doc/1', 'n1');
  INSERT INTO idempotency_keys (workspace_id, user_id, key, request_hash) VALUES (ws, me, 'k1', '\x01');
  INSERT INTO subscriptions (workspace_id, provider, external_id, status) VALUES (ws, 'stripe', 'sub-' || mark, 'active');
  SELECT reservation_id INTO hold FROM reserve_budget('j1', 0.5);
  PERFORM settle_budget(hold, 0.2, 100, 'llm', 'p', 'u1', room, 'm');
  PERFORM reservation_id FROM reserve_budget('j2', 0.3);
  PERFORM take_units('private_messages');
  PERFORM append_audit('person', me::text, me, mark, NULL, NULL, '{}');
  INSERT INTO verified_domains (workspace_id, domain, dns_token) VALUES (ws, 'co.test', 'tok');
  INSERT INTO sso_connections (workspace_id, kind, issuer, config_json) VALUES (ws, 'oidc', 'https://idp.test', '{}');
  INSERT INTO directory_links (workspace_id, token_hash) VALUES (ws, sha256(convert_to('dir' || mark, 'UTF8')));
  INSERT INTO retention_rules (workspace_id, of_what, keep_days, set_by) VALUES (ws, 'log', 30, me);
  INSERT INTO legal_holds (workspace_id, name, people, set_by) VALUES (ws, mark, ARRAY[me], me);
  INSERT INTO siem_targets (workspace_id, name, url) VALUES (ws, mark, 'https://siem.test');
  INSERT INTO data_jobs (workspace_id, person_id, kind, of_what) VALUES (ws, me, 'export', 'mine');
  INSERT INTO deletion_jobs (workspace_id, asked_by, parts_done) VALUES (ws, me, '{sites,computers,actors,files,search}');
END $$;
