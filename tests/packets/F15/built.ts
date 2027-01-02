// What OPS-9 asks the two programs (services/gateway and services/actors) to be and to do.
//
// The contract this packet's builder implements, checked by OPS-9.test.ts:
//
// 1. Start. Each program has a runnable entry at src/main.ts, built to dist/main.js (the image CMD).
//    It reads PORT (gateway 8787, actors 8788 in deploy/single/compose.yaml) and answers:
//      GET /health  -> 200 { ok: true }                      liveness: the process serves HTTP
//      GET /ready   -> 200 { ready: true, checks } only while every need below is reachable,
//                      otherwise 503 { ready: false, checks: { <id>: { ok: false, error } } }
//    Needs (the compose `depends_on` and the URLs the program is given):
//      gateway: database (DATABASE_URL), rivet (RIVET_ENDPOINT), bifrost (BIFROST_URL)
//      actors:  database, rivet, bifrost, quick (QUICK_URL)
//
// 2. Stop without losing a step. Each program has src/lifecycle.ts exporting
//      createLifecycle(options?: { graceMs?: number }): Lifecycle
//    interface Lifecycle {
//      readonly stopping: boolean
//      runStep<T>(name: string, step: () => Promise<T>): Promise<T>  // a tracked unit of work
//      onClose(close: () => Promise<void> | void): void              // resources close once, after steps
//      shutdown(reason?: string): Promise<void>                      // idempotent; awaits every step
//    }
//    SIGTERM/SIGINT in main.ts call shutdown and exit 0 after it resolves, inside the compose
//    stop_grace_period (gateway 30s, actors 60s). A step running when the signal arrives runs to
//    its saved result; shutdown never returns before the tracked steps settle.
//
// 3. Migrations. services/gateway/src/migrate.ts, built to dist/migrate.js (the compose `migrate`
//    command), reads DATABASE_URL (the app_owner URL) and APP_WEB_PASSWORD, optionally
//    MIGRATIONS_DIR, runs every contracts/postgres/*.sql except test_*.sql in file order through
//    the once-only migration runner, then ensures the sign-in role app_web exists:
//      LOGIN NOINHERIT NOBYPASSRLS, password APP_WEB_PASSWORD,
//      GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE.
//    It exits 0 on success and non-zero when the database says no.
//
// 4. compose.ts reads the folder compose/. Each program has src/compose.ts beside src/compose/:
//      composeEntries(dir?: string): string[]   // sorted top-level .ts/.js/.mjs pieces, no tests/.d.ts
//      loadCompose<T = unknown>(dir?: string): Promise<T[]>  // imports them in order, default export first
//    With no argument the folder is ./compose next to this file. A missing folder is an empty list.
//
// 5. Images. services/<program>/Dockerfile is pinned to the node image in build/stack.json
//    (images.node), EXPOSEs its PORT, runs dist/main.js, and the gateway image also carries
//    dist/migrate.js.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HERE = join(import.meta.dirname, '../../..');
export const SQL_DIR = join(HERE, 'contracts/postgres');
export const COMPOSE_FILE = join(HERE, 'deploy/single/compose.yaml');
export const ENV_EXAMPLE = join(HERE, 'deploy/.env.example');

export type NeedId = 'database' | 'rivet' | 'bifrost' | 'quick';
export type ProgramId = 'gateway' | 'actors';

export interface ProgramSpec {
  id: ProgramId;
  folder: string;
  port: number;
  needs: readonly NeedId[];
  extraEnvKeys: readonly string[];
}

export const PROGRAMS: readonly ProgramSpec[] = [
  {
    id: 'gateway',
    folder: 'services/gateway',
    port: 8787,
    needs: ['database', 'rivet', 'bifrost'],
    extraEnvKeys: ['SESSION_SECRET'],
  },
  {
    id: 'actors',
    folder: 'services/actors',
    port: 8788,
    needs: ['database', 'rivet', 'bifrost', 'quick'],
    extraEnvKeys: ['QUICK_URL'],
  },
];

export const programOf = (id: ProgramId): ProgramSpec => {
  const found = PROGRAMS.find((p) => p.id === id);
  if (!found) throw notBuilt(`Unknown program ${id}`);
  return found;
};

export function notBuilt(what: string): Error {
  return new Error(`not built: F15. ${what}`);
}

export const pathIn = (program: ProgramSpec, ...parts: string[]): string => join(HERE, program.folder, ...parts);

const firstExisting = (candidates: readonly string[]): string | undefined => candidates.find((p) => existsSync(p));

/** The runnable main entry: the built image artifact when present, otherwise the TypeScript source. */
export function mainEntry(program: ProgramSpec): string {
  const found = firstExisting([pathIn(program, 'dist/main.js'), pathIn(program, 'src/main.ts')]);
  if (!found) throw notBuilt(`There is no ${program.folder}/src/main.ts (and no dist/main.js)`);
  return found;
}

export function migrateEntry(): string {
  const gateway = programOf('gateway');
  const found = firstExisting([pathIn(gateway, 'dist/migrate.js'), pathIn(gateway, 'src/migrate.ts')]);
  if (!found) throw notBuilt('There is no services/gateway/src/migrate.ts (and no dist/migrate.js)');
  return found;
}

export function lifecyclePath(program: ProgramSpec): string {
  const path = pathIn(program, 'src/lifecycle.ts');
  if (!existsSync(path)) throw notBuilt(`There is no ${program.folder}/src/lifecycle.ts`);
  return path;
}

export function composeLoaderPath(program: ProgramSpec): string {
  const path = pathIn(program, 'src/compose.ts');
  if (!existsSync(path)) throw notBuilt(`There is no ${program.folder}/src/compose.ts`);
  return path;
}

export function dockerfilePath(program: ProgramSpec): string {
  return pathIn(program, 'Dockerfile');
}

/** Opens a TypeScript/JavaScript module the packet owns, the way F02/F03 open their doors. */
export async function openModule<T = Record<string, unknown>>(path: string): Promise<T> {
  return (await import(/* @vite-ignore */ pathToFileURL(path).href)) as T;
}

export interface Lifecycle {
  readonly stopping: boolean;
  runStep: <T>(name: string, step: () => Promise<T>) => Promise<T>;
  onClose: (close: () => Promise<void> | void) => void;
  shutdown: (reason?: string) => Promise<void>;
}

export interface ComposeLoader {
  composeDir?: string;
  composeEntries: (dir?: string) => string[];
  loadCompose: <T = unknown>(dir?: string) => Promise<T[]>;
}

export function stackImages(): { node: string; postgres: string } {
  const stack = JSON.parse(readFileSync(join(HERE, 'build/stack.json'), 'utf8')) as {
    images: { node: string; postgres: string };
  };
  return stack.images;
}

/** Names and raw example values of deploy/.env.example, comments stripped. */
export function exampleEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(ENV_EXAMPLE, 'utf8').split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match?.[1]) continue;
    let value = match[2] ?? '';
    const comment = value.search(/\s#/);
    if (comment >= 0) value = value.slice(0, comment);
    out[match[1]] = value.trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return out;
}

const actorPrivateKey = (): string => {
  const pair = generateKeyPairSync('ed25519');
  return pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
};

const secretFor = (name: string): string =>
  name === 'ACTOR_TOKEN_PRIVATE_KEY' ? actorPrivateKey() : randomBytes(24).toString('hex');

/**
 * A complete environment for a program under test: every setting the example lists has a usable
 * value (placeholders become fresh secrets), and the caller overrides the addresses of its needs.
 */
export function programEnv(program: ProgramSpec, overrides: Record<string, string>): NodeJS.ProcessEnv {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  for (const [key, value] of Object.entries(exampleEnv())) {
    env[key] = /change-me/i.test(value) ? secretFor(key) : value;
  }
  Object.assign(env, overrides);
  env.NODE_ENV = 'test';
  env.FAKES = 'off';
  env.NODE_NO_WARNINGS = '1';
  env.PORT = overrides.PORT ?? String(program.port);
  return env;
}

/** The environment the one-shot migrate command gets: the owner URL and the app_web password. */
export function migrateEnv(ownerUrl: string, appWebPassword: string): NodeJS.ProcessEnv {
  const gateway = programOf('gateway');
  return programEnv(gateway, {
    DATABASE_URL: ownerUrl,
    APP_WEB_PASSWORD: appWebPassword,
    MIGRATIONS_DIR: SQL_DIR,
  });
}
