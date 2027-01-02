// DAT-4: Drizzle's types match the SQL.
// Builds the database from contracts/postgres/*.sql, reads it back with drizzle-kit,
// compares it with packages/db's Drizzle schema, and verifies the difference is empty
// (and that a planted drift is caught).
// Foreign keys are the one thing not read with drizzle-kit: its read-back lists the columns of a two-column
// key in table order and loses which goes with which. Their pairs come from pg_constraint in the same database.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DB_PKG, dbSchemaConfig, drizzleKitBin, HERE, openDbPackage } from './built.ts';
import { oncePostgres } from './pg.ts';

const pg = oncePostgres();
const SQL_DIR = join(HERE, 'contracts/postgres');
const IGNORED_TABLES = new Set(['schema_migrations']);

type SnapColumn = {
  name: string;
  type: string;
  notNull?: boolean;
  primaryKey?: boolean;
  default?: unknown;
  dimensions?: number;
};
type SnapFk = {
  columnsFrom: string[];
  tableTo: string;
  columnsTo: string[];
};
type SnapTable = {
  name: string;
  schema?: string;
  columns: Record<string, SnapColumn>;
  compositePrimaryKeys?: Record<string, { columns: string[] }>;
  foreignKeys?: Record<string, SnapFk>;
};
type Snapshot = {
  tables: Record<string, SnapTable>;
};
type FkSignatures = Map<string, string[]>;

const TYPE_ALIASES: Record<string, string> = {
  'timestamp with time zone': 'timestamptz',
  'timestamp without time zone': 'timestamp',
  'time without time zone': 'time',
  'time with time zone': 'timetz',
  'character varying': 'varchar',
  int2: 'smallint',
  int4: 'integer',
  int8: 'bigint',
  bool: 'boolean',
  smallserial: 'smallint',
  serial: 'integer',
  bigserial: 'bigint',
};

const normalizeType = (col: SnapColumn): string => {
  const raw = col.type
    .trim()
    .toLowerCase()
    .replace(/\s*,\s*/g, ',');
  const isArray = raw.endsWith('[]') || (col.dimensions ?? 0) > 0;
  const base = raw.replace(/\[\]$/, '').trim();
  const mapped = TYPE_ALIASES[base] ?? base;
  return isArray ? `${mapped}[]` : mapped;
};

const isSerial = (col: SnapColumn): boolean => /^(small|big)?serial$/.test(col.type.trim().toLowerCase());

const primaryKeyCols = (table: SnapTable): string[] => {
  const cols = new Set<string>();
  for (const col of Object.values(table.columns)) {
    if (col.primaryKey) cols.add(col.name);
  }
  for (const pk of Object.values(table.compositePrimaryKeys ?? {})) {
    for (const col of pk.columns) cols.add(col);
  }
  return [...cols].sort();
};

/** One foreign key as its column pairs. The pairs are sorted, so only which column goes with which counts. */
const fkSignature = (columnsFrom: string[], tableTo: string, columnsTo: string[]): string =>
  `${tableTo}(${columnsFrom
    .map((from, i) => `${from}=${columnsTo[i]}`)
    .sort()
    .join(',')})`;

const authoredFks = (table: SnapTable): string[] =>
  Object.values(table.foreignKeys ?? {})
    .map((fk) => fkSignature(fk.columnsFrom, fk.tableTo, fk.columnsTo))
    .sort();

// drizzle-kit writes the public schema as "".
const publicTables = (snap: Snapshot): Map<string, SnapTable> => {
  const map = new Map<string, SnapTable>();
  for (const table of Object.values(snap.tables)) {
    if ((table.schema || 'public') !== 'public' || IGNORED_TABLES.has(table.name)) continue;
    map.set(table.name, table);
  }
  return map;
};

const diffColumn = (tableName: string, sqlCol: SnapColumn, tsCol: SnapColumn): string[] => {
  const diffs: string[] = [];
  const sqlType = normalizeType(sqlCol);
  const tsType = normalizeType(tsCol);
  if (sqlType !== tsType) diffs.push(`${tableName}.${sqlCol.name}: SQL type ${sqlType} != Drizzle type ${tsType}`);
  const sqlNotNull = Boolean(sqlCol.notNull || sqlCol.primaryKey);
  const tsNotNull = Boolean(tsCol.notNull || tsCol.primaryKey);
  if (sqlNotNull !== tsNotNull) {
    diffs.push(`${tableName}.${sqlCol.name}: SQL notNull=${sqlNotNull} != Drizzle notNull=${tsNotNull}`);
  }
  const sqlHasDefault = sqlCol.default !== undefined || isSerial(sqlCol);
  const tsHasDefault = tsCol.default !== undefined || isSerial(tsCol);
  if (sqlHasDefault !== tsHasDefault) {
    diffs.push(`${tableName}.${sqlCol.name}: SQL hasDefault=${sqlHasDefault} != Drizzle hasDefault=${tsHasDefault}`);
  }
  return diffs;
};

const diffTable = (sqlTable: SnapTable, sqlFks: string[], tsTable: SnapTable): string[] => {
  const diffs: string[] = [];
  const sqlCols = new Map(Object.values(sqlTable.columns).map((c) => [c.name, c]));
  const tsCols = new Map(Object.values(tsTable.columns).map((c) => [c.name, c]));

  for (const [name, col] of sqlCols) {
    const match = tsCols.get(name);
    if (!match) diffs.push(`${sqlTable.name}.${name}: missing from Drizzle schema`);
    else diffs.push(...diffColumn(sqlTable.name, col, match));
  }
  for (const name of tsCols.keys()) {
    if (!sqlCols.has(name)) diffs.push(`${sqlTable.name}.${name}: extra in Drizzle schema`);
  }
  const sqlPk = primaryKeyCols(sqlTable);
  const tsPk = primaryKeyCols(tsTable);
  if (JSON.stringify(sqlPk) !== JSON.stringify(tsPk)) {
    diffs.push(`${sqlTable.name}: SQL PK [${sqlPk.join(',')}] != Drizzle PK [${tsPk.join(',')}]`);
  }
  const tsFks = authoredFks(tsTable);
  if (JSON.stringify(sqlFks) !== JSON.stringify(tsFks)) {
    diffs.push(`${sqlTable.name}: SQL FKs [${sqlFks.join('; ')}] != Drizzle FKs [${tsFks.join('; ')}]`);
  }
  return diffs;
};

const diffSnapshots = (sqlSnap: Snapshot, sqlFks: FkSignatures, tsSnap: Snapshot): string[] => {
  const diffs: string[] = [];
  const sqlTables = publicTables(sqlSnap);
  const tsTables = publicTables(tsSnap);
  for (const [name, table] of sqlTables) {
    const match = tsTables.get(name);
    if (!match) diffs.push(`table ${name}: missing from Drizzle schema`);
    else diffs.push(...diffTable(table, sqlFks.get(name) ?? [], match));
  }
  for (const name of tsTables.keys()) {
    if (!sqlTables.has(name)) diffs.push(`table ${name}: extra in Drizzle schema`);
  }
  return diffs;
};

const findSnapshot = (outDir: string): Snapshot | undefined => {
  const metaDir = join(outDir, 'meta');
  if (!existsSync(metaDir)) return undefined;
  const file = readdirSync(metaDir).find((f) => f.endsWith('_snapshot.json'));
  return file ? (JSON.parse(readFileSync(join(metaDir, file), 'utf8')) as Snapshot) : undefined;
};

const runDrizzleKit = (bin: string, subcommand: 'pull' | 'generate', configPath: string): void => {
  const ran = spawnSync(bin, [subcommand, '--config', configPath], {
    cwd: join(HERE, DB_PKG),
    encoding: 'utf8',
    maxBuffer: 1e8,
  });
  if (ran.status !== 0) {
    throw new Error(`drizzle-kit ${subcommand} failed (${ran.status}): ${ran.stdout}${ran.stderr}`);
  }
};

const generateSnapshot = (bin: string, schema: string | string[]): Snapshot => {
  const dir = mkdtempSync(join(tmpdir(), 'f03-dk-gen-'));
  try {
    const outDir = join(dir, 'out');
    const cfg = join(dir, 'drizzle.config.mjs');
    writeFileSync(
      cfg,
      `export default { dialect: 'postgresql', schema: ${JSON.stringify(schema)}, out: ${JSON.stringify(outDir)} };\n`,
    );
    runDrizzleKit(bin, 'generate', cfg);
    const snap = findSnapshot(outDir);
    if (!snap) throw new Error(`drizzle-kit generate produced no snapshot in ${outDir}`);
    return snap;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const pullSnapshot = (bin: string, url: string): Snapshot => {
  const dir = mkdtempSync(join(tmpdir(), 'f03-dk-pull-'));
  try {
    const outDir = join(dir, 'out');
    const cfg = join(dir, 'drizzle.config.mjs');
    writeFileSync(
      cfg,
      `export default { dialect: 'postgresql', out: ${JSON.stringify(outDir)}, dbCredentials: { url: ${JSON.stringify(url)} } };\n`,
    );
    runDrizzleKit(bin, 'pull', cfg);
    const direct = findSnapshot(outDir);
    if (direct) return direct;
    const pulledSchema = join(outDir, 'schema.ts');
    if (!existsSync(pulledSchema)) throw new Error(`drizzle-kit pull produced no schema.ts in ${outDir}`);
    return generateSnapshot(bin, pulledSchema);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const applyContractSql = (dbName: string): void => {
  const server = pg();
  const files = readdirSync(SQL_DIR)
    .filter((f) => f.endsWith('.sql') && !f.startsWith('test_'))
    .sort();
  for (const file of files) {
    const ran = server.psqlFile(dbName, join(SQL_DIR, file));
    if (!ran.ok) throw new Error(`Failed applying ${file}: ${ran.out}`);
  }
};

const FK_PAIRS_SQL = `COPY (
  SELECT json_build_object(
    'table', source.relname,
    'tableTo', target.relname,
    'columnsFrom', json_agg(source_col.attname ORDER BY pair.position),
    'columnsTo', json_agg(target_col.attname ORDER BY pair.position))
  FROM pg_constraint fk
  JOIN pg_class source ON source.oid = fk.conrelid
  JOIN pg_class target ON target.oid = fk.confrelid
  CROSS JOIN LATERAL unnest(fk.conkey, fk.confkey) WITH ORDINALITY AS pair(source_num, target_num, position)
  JOIN pg_attribute source_col ON source_col.attrelid = fk.conrelid AND source_col.attnum = pair.source_num
  JOIN pg_attribute target_col ON target_col.attrelid = fk.confrelid AND target_col.attnum = pair.target_num
  WHERE fk.contype = 'f' AND source.relnamespace = 'public'::regnamespace
  GROUP BY fk.oid, source.relname, target.relname
) TO STDOUT;`;

const databaseFks = (dbName: string): FkSignatures => {
  const ran = pg().psql(dbName, FK_PAIRS_SQL);
  if (!ran.ok) throw new Error(`Failed reading the foreign keys: ${ran.out}`);
  const byTable: FkSignatures = new Map();
  for (const line of ran.out.split('\n').filter(Boolean)) {
    const fk = JSON.parse(line) as SnapFk & { table: string };
    const signature = fkSignature(fk.columnsFrom, fk.tableTo, fk.columnsTo);
    byTable.set(fk.table, [...(byTable.get(fk.table) ?? []), signature].sort());
  }
  return byTable;
};

describe('DAT-4', () => {
  it('matches the SQL database when read back with drizzle-kit', async () => {
    const mod = await openDbPackage();
    const { schema } = await dbSchemaConfig();
    const bin = drizzleKitBin();
    expect(Object.keys(mod.schema).length).toBeGreaterThanOrEqual(40);

    const server = pg();
    const { name, ownerUrl } = server.createDb('dat4_match');
    applyContractSql(name);

    const pulled = pullSnapshot(bin, ownerUrl);
    const authored = generateSnapshot(bin, schema);
    expect(publicTables(pulled).size).toBeGreaterThanOrEqual(40);
    expect(diffSnapshots(pulled, databaseFks(name), authored)).toEqual([]);
  }, 90_000);

  it('catches a planted SQL drift against the Drizzle schema', async () => {
    await openDbPackage();
    const { schema } = await dbSchemaConfig();
    const bin = drizzleKitBin();

    const server = pg();
    const { name, ownerUrl } = server.createDb('dat4_drift');
    applyContractSql(name);
    const drifted = server.psql(
      name,
      "ALTER TABLE users ADD COLUMN planted_drift TEXT NOT NULL DEFAULT ''; ALTER TABLE workspaces ALTER COLUMN instructions DROP NOT NULL;",
    );
    expect(drifted.ok, drifted.out).toBe(true);

    const pulled = pullSnapshot(bin, ownerUrl);
    const authored = generateSnapshot(bin, schema);
    const diffs = diffSnapshots(pulled, databaseFks(name), authored);
    expect(diffs.some((line) => line.includes('users.planted_drift'))).toBe(true);
    expect(diffs.some((line) => line.includes('workspaces.instructions'))).toBe(true);
  }, 90_000);

  it('catches a planted foreign key with its column pairs crossed', async () => {
    await openDbPackage();
    const { schema } = await dbSchemaConfig();
    const bin = drizzleKitBin();

    const server = pg();
    const { name, ownerUrl } = server.createDb('dat4_crossed');
    applyContractSql(name);
    const crossed = server.psql(
      name,
      `ALTER TABLE agent_members DROP CONSTRAINT agent_members_workspace_id_agent_id_fkey;
       ALTER TABLE agent_members ADD FOREIGN KEY (workspace_id, agent_id) REFERENCES agents(id, workspace_id) ON DELETE CASCADE;`,
    );
    expect(crossed.ok, crossed.out).toBe(true);

    const diffs = diffSnapshots(pullSnapshot(bin, ownerUrl), databaseFks(name), generateSnapshot(bin, schema));
    expect(diffs).toEqual([
      'agent_members: SQL FKs [agents(agent_id=workspace_id,workspace_id=id); users(user_id=id)]' +
        ' != Drizzle FKs [agents(agent_id=id,workspace_id=workspace_id); users(user_id=id)]',
    ]);
  }, 90_000);
});
