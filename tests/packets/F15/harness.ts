// One real program process with the needs it talks to: an ephemeral Postgres migrated by the
// gateway's own migrate command, and small HTTP fakes for Rivet, Bifrost and Quick.
import { afterAll } from 'vitest';
import { mainEntry, type NeedId, type ProgramSpec, programEnv } from './built.ts';
import { runMigrateEntry } from './migrate-contract.ts';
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
    const server = oncePostgres();
    const { ownerUrl, appWebUrl } = server.createDb(PROGRAM_DB);
    const ran = runMigrateEntry(ownerUrl);
    if (ran.status !== 0) {
      throw new Error(`migrate failed for ${PROGRAM_DB}:\n${ran.stdout}${ran.stderr}`);
    }
    return { server, db: PROGRAM_DB, appWebUrl };
  })();
  return dbPromise;
};

export interface Harness {
  program: ProgramSpec;
  handle: ProgramHandle;
  port: number;
  db: ProgramDb;
  fakes: Partial<Record<Exclude<NeedId, 'database'>, FakeNeed>>;
  close: () => Promise<void>;
}

const allFakes = new Set<FakeNeed>();
afterAll(async () => {
  await Promise.all([...allFakes].map((fake) => fake.down().catch(() => {})));
  allFakes.clear();
});

const wireNeed = (need: Exclude<NeedId, 'database'>, fake: FakeNeed, env: Record<string, string>): void => {
  if (need === 'rivet') env.RIVET_ENDPOINT = fake.credentialUrl();
  if (need === 'bifrost') {
    env.BIFROST_URL = fake.url;
    env.BIFROST_KEY = 'f15-bifrost-key';
  }
  if (need === 'quick') env.QUICK_URL = fake.url;
};

export async function startHarness(program: ProgramSpec): Promise<Harness> {
  const entry = mainEntry(program); // "not built" before anything external starts
  const db = await programDatabase();

  const fakes: Harness['fakes'] = {};
  const env: Record<string, string> = { DATABASE_URL: db.appWebUrl };
  for (const need of program.needs) {
    if (need === 'database') continue;
    const fake = new FakeNeed(need);
    await fake.start();
    allFakes.add(fake);
    fakes[need] = fake;
    wireNeed(need, fake, env);
  }

  const port = await freePort();
  env.PORT = String(port);
  const handle = startProgram(entry, programEnv(program, env), port);

  await waitForProbe(port, '/health', {
    want: (answer) => answer.status === 200,
    timeoutMs: 30_000,
    logs: handle.logs,
    label: `${program.id} /health`,
  });
  await waitForProbe(port, '/ready', {
    want: (answer) => answer.status === 200,
    timeoutMs: 45_000,
    logs: handle.logs,
    label: `${program.id} /ready`,
  });

  const close = async (): Promise<void> => {
    await handle.stop().catch(() => {});
    await Promise.all(
      Object.values(fakes).map(async (fake) => {
        if (fake) await fake.down().catch(() => {});
      }),
    );
  };

  return { program, handle, port, db, fakes, close };
}

export interface ReadyBody {
  ready?: boolean;
  checks?: Record<string, { ok?: boolean; error?: string } | boolean>;
}

export const readReady = (body: string): ReadyBody => {
  try {
    return JSON.parse(body) as ReadyBody;
  } catch {
    throw new Error(`the /ready answer is not the contract JSON: ${body.slice(0, 300)}`);
  }
};
