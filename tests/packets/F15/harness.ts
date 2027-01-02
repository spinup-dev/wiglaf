// One real program process with the needs it talks to: an ephemeral Postgres migrated by the
// gateway's own migrate command, and small HTTP fakes for Rivet, Bifrost and Quick.
import { afterAll } from 'vitest';
import { mainEntry, migrateEntry, type NeedId, type ProgramSpec, programEnv } from './built.ts';
import { migrated } from './migrate-contract.ts';
import { oncePostgres, type PgServer } from './pg.ts';
import { FakeNeed, freePort, type ProgramHandle, startProgram, waitForProbe } from './probe.ts';

export const PROGRAM_DB = 'ops9program';

export interface ProgramDb {
  server: PgServer;
  db: string;
  appWebUrl: string;
}

let dbPromise: Promise<ProgramDb> | undefined;

/** Migrates the program database once. The migrate entry must exist before Docker is touched. */
export const programDatabase = (): Promise<ProgramDb> => {
  dbPromise ??= (async () => {
    migrateEntry();
    const server = await oncePostgres();
    const { ownerUrl, appWebUrl } = server.createDb(PROGRAM_DB);
    migrated(ownerUrl);
    return { server, db: PROGRAM_DB, appWebUrl };
  })();
  return dbPromise;
};

type HttpNeed = Exclude<NeedId, 'database'>;
type Fakes = Partial<Record<HttpNeed, FakeNeed>>;

export interface Harness {
  program: ProgramSpec;
  handle: ProgramHandle;
  port: number;
  db: ProgramDb;
  fakes: Fakes;
  close: () => Promise<void>;
}

const allFakes = new Set<FakeNeed>();
afterAll(async () => {
  await Promise.all([...allFakes].map((fake) => fake.down()));
  allFakes.clear();
});

const addressOf = (need: HttpNeed, fake: FakeNeed): Record<string, string> => {
  if (need === 'rivet') return { RIVET_ENDPOINT: fake.credentialUrl() };
  return need === 'bifrost' ? { BIFROST_URL: fake.url } : { QUICK_URL: fake.url };
};

const startFakes = async (program: ProgramSpec): Promise<{ fakes: Fakes; env: Record<string, string> }> => {
  const fakes: Fakes = {};
  const env: Record<string, string> = {};
  for (const need of program.needs) {
    if (need === 'database') continue;
    const fake = new FakeNeed(need);
    await fake.up();
    allFakes.add(fake);
    fakes[need] = fake;
    Object.assign(env, addressOf(need, fake));
  }
  return { fakes, env };
};

const isUp = (handle: ProgramHandle, label: string, path: string): Promise<unknown> =>
  waitForProbe(handle.port, path, {
    want: (answer) => answer.status === 200,
    timeoutMs: 30_000,
    logs: handle.logs,
    label: `${label} ${path}`,
  });

export async function startHarness(program: ProgramSpec): Promise<Harness> {
  const entry = mainEntry(program); // "not built" before anything external starts
  const db = await programDatabase();
  const { fakes, env } = await startFakes(program);
  const port = await freePort();
  const settings = { ...env, DATABASE_URL: db.appWebUrl, PORT: String(port) };
  const handle = startProgram(entry, programEnv(program, settings), port);

  await isUp(handle, program.id, '/health');
  await isUp(handle, program.id, '/ready');

  const close = async (): Promise<void> => {
    await handle.stop();
    await Promise.all(Object.values(fakes).map((fake) => fake.down()));
  };
  return { program, handle, port, db, fakes, close };
}

export interface ReadyBody {
  ready?: boolean;
  checks?: Record<string, { ok?: boolean; error?: string }>;
}

export const readReady = (body: string): ReadyBody => {
  try {
    return JSON.parse(body) as ReadyBody;
  } catch {
    throw new Error(`the /ready answer is not the contract JSON: ${body.slice(0, 300)}`);
  }
};
