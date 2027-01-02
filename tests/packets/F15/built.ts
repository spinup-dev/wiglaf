// What OPS-9 asks the two programs (services/gateway and services/actors) to be and to do.
//
// The contract this packet's builder implements, checked by OPS-9.test.ts:
//
// 1. Start. Each program's entry is src/main.ts. Node runs it as it is, and the image runs it as
//    dist/main.js. It gets the settings that deploy/single/compose.yaml gives its service and no
//    others, listens on PORT, and answers:
//      GET /health  -> 200 { ok: true }                      the process serves HTTP, whatever its needs do
//      GET /ready   -> 200 { ready: true, checks: { <id>: { ok: true } } } while every need is reachable,
//                      otherwise 503 { ready: false, checks: { <id>: { ok: false, error } } }
//    Each /ready asks the needs then and there, never from memory, and answers within 3 seconds (the
//    health check's timeout in compose.yaml) also when a need takes the call and says nothing.
//    Needs, as in depends_on and the addresses the program is given:
//      gateway: database (DATABASE_URL), rivet (RIVET_ENDPOINT), bifrost (BIFROST_URL)
//      actors:  database, rivet, bifrost, quick (QUICK_URL)
//    The HTTP needs are fakes here, which answer every path with 200 and a small JSON body.
//
// 2. Stop without losing a step. Each program has src/lifecycle.ts exporting
//      createLifecycle(options?: { graceMs?: number }): Lifecycle
//    interface Lifecycle {
//      readonly stopping: boolean
//      runStep<T>(name: string, step: () => Promise<T>): Promise<T>  // a tracked unit of work
//      onClose(close: () => Promise<void> | void): void              // resources close once, after steps
//      shutdown(reason?: string): Promise<void>                      // idempotent; awaits every step
//    }
//    shutdown resolves only when every tracked step has settled and the resources are closed. A step
//    that fails gives its error to its own caller and doesn't hold up the stop. A step that arrives
//    during a stop is refused before it begins, or finished before the resources close. When graceMs
//    runs out first, shutdown rejects, so a lost step never looks like a clean stop.
//    SIGTERM and SIGINT in main.ts call shutdown, and the process exits 0 after it resolves, inside the
//    stop_grace_period of compose.yaml. A request that is under way counts as work: it gets its whole answer.
//
// 3. Migrations. services/gateway/src/migrate.ts, in the image dist/migrate.js, gets DATABASE_URL (as
//    app_owner) and APP_WEB_PASSWORD and nothing else. It runs each *.sql of contracts/postgres except
//    test_*.sql once, in file order (MIGRATIONS_DIR names another folder), then makes sure of the sign-in:
//      app_web LOGIN NOINHERIT NOBYPASSRLS, password APP_WEB_PASSWORD,
//      GRANT app_rw, app_auth, app_catalog TO app_web WITH INHERIT FALSE, SET TRUE.
//    It exits 0 on success and non-zero when the database says no. F03's migrate() does the work.
//
// 4. compose.ts reads the folder compose/. Each program has src/compose.ts beside src/compose/:
//      composeEntries(dir?: string): string[]   // sorted top-level .ts/.js/.mjs pieces, no tests/.d.ts
//      loadCompose<T = unknown>(dir?: string): Promise<T[]>  // imports them in order, default export first
//    With no argument the folder is ./compose next to this file. A missing folder is an empty list.
//
// 5. Images. services/<program>/Dockerfile starts from the node image in build/stack.json (images.node),
//    EXPOSEs its PORT, and has CMD ["node", "dist/main.js"] as a list, so that the stop signal reaches
//    node and not a shell. The gateway's image also carries dist/migrate.js and contracts/postgres.
import { spawnSync } from 'node:child_process';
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
}

export const PROGRAMS: readonly ProgramSpec[] = [
  {
    id: 'gateway',
    folder: 'services/gateway',
    port: 8787,
    needs: ['database', 'rivet', 'bifrost'],
  },
  {
    id: 'actors',
    folder: 'services/actors',
    port: 8788,
    needs: ['database', 'rivet', 'bifrost', 'quick'],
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

const builtFile = (program: ProgramSpec, name: string): string => {
  const path = pathIn(program, name);
  if (!existsSync(path)) throw notBuilt(`There is no ${program.folder}/${name}`);
  return path;
};

/** Always the source: a dist/ left over from an earlier build would test old code. */
export const mainEntry = (program: ProgramSpec): string => builtFile(program, 'src/main.ts');
export const migrateEntry = (): string => builtFile(programOf('gateway'), 'src/migrate.ts');
export const lifecyclePath = (program: ProgramSpec): string => builtFile(program, 'src/lifecycle.ts');
export const composeLoaderPath = (program: ProgramSpec): string => builtFile(program, 'src/compose.ts');
export const dockerfilePath = (program: ProgramSpec): string => builtFile(program, 'Dockerfile');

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
  composeEntries: (dir?: string) => string[];
  loadCompose: <T = unknown>(dir?: string) => Promise<T[]>;
}

export function stackImages(): { node: string; postgres: string } {
  const stack = JSON.parse(readFileSync(join(HERE, 'build/stack.json'), 'utf8')) as {
    images: { node: string; postgres: string };
  };
  return stack.images;
}

/** What a process needs of this machine. Nothing else of it may leak into a program under test. */
const machineEnv = (): Record<string, string> => {
  const names = ['PATH', 'HOME', 'TMPDIR', 'DOCKER_HOST', 'DOCKER_CONFIG', 'DOCKER_CONTEXT'];
  return Object.fromEntries(names.flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])));
};

/** The settings compose.yaml gives one service, with the values of deploy/.env.example. */
const composeSettings = (service: string): Record<string, string> => {
  const args = ['compose', '--env-file', ENV_EXAMPLE, '-f', COMPOSE_FILE, 'config', '--format', 'json'];
  const ran = spawnSync('docker', args, { cwd: HERE, encoding: 'utf8', env: machineEnv(), maxBuffer: 1e8 });
  if (ran.status !== 0) throw new Error(`docker compose config failed: ${ran.error?.message ?? ran.stderr}`);
  const { services } = JSON.parse(ran.stdout) as {
    services: Record<string, { environment?: Record<string, string> }>;
  };
  return services[service]?.environment ?? {};
};

const actorPrivateKey = (): string => {
  const pair = generateKeyPairSync('ed25519');
  return pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
};

/** A closed door on this machine, in place of every real address in the example. */
const NOWHERE = 'https://127.0.0.1:9';

const usable = (name: string, value: string): string => {
  if (name === 'ACTOR_TOKEN_PRIVATE_KEY') return actorPrivateKey();
  if (/change-me/i.test(value)) return randomBytes(32).toString('hex');
  return value.startsWith('https://') ? NOWHERE : value;
};

/** Exactly the settings the program gets on the server. The caller says where its needs are. */
export function programEnv(program: ProgramSpec, overrides: Record<string, string>): NodeJS.ProcessEnv {
  const given = Object.entries(composeSettings(program.id)).map(([name, value]) => [name, usable(name, value)]);
  return { ...machineEnv(), ...Object.fromEntries(given), ...overrides };
}

/** All that compose.yaml gives the one-shot migrate command. */
export const migrateEnv = (url: string, appWebPassword: string, migrationsDir?: string): NodeJS.ProcessEnv => ({
  ...machineEnv(),
  DATABASE_URL: url,
  APP_WEB_PASSWORD: appWebPassword,
  ...(migrationsDir ? { MIGRATIONS_DIR: migrationsDir } : {}),
});
