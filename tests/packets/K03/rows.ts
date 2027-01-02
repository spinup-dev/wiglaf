// What signing up leaves in the database, read as the owner of the tables, so no row rule hides anything.
import { createHash, randomBytes } from 'node:crypto';
import type { World } from './world.ts';

const TABLES = [
  ...['users', 'workspaces', 'memberships', 'agreements', 'agents', 'helpers', 'user_settings'],
  ...['auth_accounts', 'auth_sessions'],
];
/** How many rows there are of everything that a sign-up makes. */
export const countAll = (world: World): Record<string, number> =>
  world.look(`SELECT json_build_object(${TABLES.map((t) => `'${t}', (SELECT count(*) FROM ${t})`).join(', ')});`);

type Workspace = {
  id: string;
  type: string;
  plan: string;
  month_cap_usd: number;
  day_cap_usd: number;
  task_cap_usd: number;
} & {
  monthly_private_messages: number;
  monthly_computer_ms: number;
  monthly_browser_ms: number;
  storage_bytes: number;
  made_apps: number;
};
export type Person = {
  id: string;
  display_name: string;
  workspaces: Workspace[];
  memberships: { workspace_id: string; role: string }[];
  agents: { id: string; workspace_id: string }[];
  helpers: { workspace_id: string; name: string; trade: string }[];
  settings: { workspace_id: string; language: string; time_zone: string }[];
  agreements: { document: string; version: string }[];
  sessions: { id: string }[];
  providers: string[];
};

const list = (name: string, query: string): string =>
  `'${name}', (SELECT COALESCE(json_agg(x), '[]') FROM (${query}) x)`;

/** Everyone with this address, however it's written, with all that is theirs. */
export const peopleAt = (world: World, email: string): Person[] =>
  world.look(`SELECT COALESCE(json_agg(json_build_object('id', u.id, 'display_name', u.display_name,
    ${list('workspaces', 'SELECT w.* FROM workspaces w WHERE w.created_by = u.id')},
    ${list('memberships', 'SELECT m.* FROM memberships m WHERE m.user_id = u.id')},
    ${list('agents', "SELECT a.* FROM agents a WHERE a.owner_id = u.id AND a.owner_kind = 'person'")},
    ${list('helpers', 'SELECT h.* FROM helpers h JOIN workspaces w ON w.id = h.workspace_id WHERE w.created_by = u.id ORDER BY h.name')},
    ${list('settings', 'SELECT s.* FROM user_settings s WHERE s.user_id = u.id')},
    ${list('agreements', 'SELECT a.document, a.version FROM agreements a WHERE a.user_id = u.id ORDER BY a.document, a.version')},
    ${list('sessions', 'SELECT s.id FROM auth_sessions s WHERE s.user_id = u.id ORDER BY s.created_at, s.id')},
    'providers', (SELECT COALESCE(json_agg(a.provider_id ORDER BY a.provider_id), '[]') FROM auth_accounts a WHERE a.user_id = u.id))), '[]')
    FROM users u WHERE lower(u.email) = lower('${email}');`);

export const onePersonAt = (world: World, email: string): Person => {
  const [person, ...more] = peopleAt(world, email);
  if (!person || more.length) throw new Error(`There are ${more.length + (person ? 1 : 0)} people at ${email}, not 1`);
  return person;
};

/** From now on Postgres refuses the last row that a sign-up puts into this table. Gives back how to end that. */
export const refuse = (world: World, table: string, rowsBefore = 0): (() => void) => {
  const name = `k03_refuse_${table}`;
  // As its owner it counts past the row rules. Rows of the same INSERT that came before count too.
  const isLast = rowsBefore
    ? `(SELECT count(*) FROM ${table} t WHERE t.workspace_id = NEW.workspace_id) >= ${rowsBefore}`
    : 'true';
  world.sql(`CREATE FUNCTION ${name}() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
    BEGIN IF ${isLast} THEN RAISE EXCEPTION 'refused by the test'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER ${name} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}();`);
  return () => world.sql(`DROP TRIGGER ${name} ON ${table}; DROP FUNCTION ${name}();`);
};

export type Invited = { token: string; workspaceId: string };
/** An invitation into the workspace of this person. A guest's is for one channel, made here too. */
export const invite = (world: World, from: Person, email: string, role: 'member' | 'guest'): Invited => {
  const token = randomBytes(24).toString('base64url');
  const hash = createHash('sha256').update(token).digest('hex');
  const workspaceId = from.workspaces[0]?.id ?? '';
  world.sql(`WITH channel AS (INSERT INTO agents (workspace_id, product_id, owner_kind, owner_id, visibility, title, guests)
      VALUES ('${workspaceId}', 'assistant', 'channel', '${from.id}', 'members', 'march-launch', true) RETURNING id)
    INSERT INTO invitations (workspace_id, email, role, agent_id, token_hash, invited_by)
      SELECT '${workspaceId}', '${email}', '${role}', ${role === 'guest' ? 'channel.id' : 'NULL'}, '\\x${hash}', '${from.id}' FROM channel;`);
  return { token, workspaceId };
};
