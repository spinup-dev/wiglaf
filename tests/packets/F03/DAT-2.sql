-- DAT-2: every public table with a workspace_id column has RLS enabled, RLS forced, and at least one policy.
SET client_min_messages = notice;

DO $$
DECLARE
  total_ws_tables INT;
  open_tables TEXT;
BEGIN
  SELECT count(*) INTO total_ws_tables
  FROM pg_class c
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' AND NOT a.attisdropped
  WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace;

  ASSERT total_ws_tables >= 35, 'expected all migrated workspace tables, found only ' || total_ws_tables;

  SELECT COALESCE(string_agg(c.relname, ' ' ORDER BY c.relname), '') INTO open_tables
  FROM pg_class c
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'workspace_id' AND NOT a.attisdropped
  WHERE c.relkind = 'r'
    AND c.relnamespace = 'public'::regnamespace
    AND NOT (
      c.relrowsecurity
      AND c.relforcerowsecurity
      AND EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid)
    );

  ASSERT open_tables = '', 'tables with workspace_id missing a forced row rule: ' || open_tables;
  RAISE NOTICE 'ok DAT-2 all % workspace tables have a forced row rule', total_ws_tables;
END $$;
