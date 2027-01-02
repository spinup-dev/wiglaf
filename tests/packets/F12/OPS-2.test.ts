// OPS-2: deploy/single/compose.yaml is valid, every service has a health check, a memory limit
// and a fixed image version, all are healthy within 90 seconds, and the limits add up to less than 8 GB.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HERE = join(import.meta.dirname, '../../..');
const COMPOSE = 'deploy/single/compose.yaml';
const EXAMPLE = 'deploy/.env.example';
const SERVER_BYTES = 8 * 1024 ** 3;
const NINETY_SECONDS = 90_000;
const SERVICES = ['caddy', 'gateway', 'actors', 'quick', 'migrate', 'postgres', 'rivet', 'bifrost'];

type Healthcheck = {
  test?: unknown;
  disable?: boolean;
  interval?: unknown;
  retries?: unknown;
  start_period?: unknown;
};
type Dependency = { condition?: string };
type Service = {
  image?: string;
  mem_limit?: unknown;
  healthcheck?: Healthcheck;
  restart?: string;
  depends_on?: Record<string, Dependency>;
  deploy?: { resources?: { limits?: { memory?: unknown } } };
};
type Compose = { services?: Record<string, Service> };

const envNames = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line)?.[1])
    .filter((name): name is string => Boolean(name));

const cleanEnv = (): NodeJS.ProcessEnv => {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of envNames(readFileSync(join(HERE, EXAMPLE), 'utf8'))) delete env[key];
  return env;
};

const runCompose = () => {
  const done = spawnSync(
    'docker',
    ['compose', '--env-file', join(HERE, EXAMPLE), '-f', join(HERE, COMPOSE), 'config', '--format', 'json'],
    { cwd: HERE, encoding: 'utf8', env: cleanEnv(), maxBuffer: 1e8 },
  );
  return {
    status: done.status,
    stdout: done.stdout ?? '',
    stderr: done.stderr ?? '',
    error: done.error,
  };
};

const configOf = (): Compose => {
  const ran = runCompose();
  if (ran.error) throw new Error(`not built: F12. docker compose cannot run: ${ran.error.message}`);
  if (ran.status !== 0) throw new Error(`docker compose config failed: ${ran.stderr || ran.stdout}`);
  return JSON.parse(ran.stdout) as Compose;
};

const servicesOf = (): Record<string, Service> => configOf().services ?? {};

const hasActiveHealthcheck = (service: Service): boolean => {
  const check = service.healthcheck;
  if (!check || check.disable === true) return false;
  if (Array.isArray(check.test)) return check.test.length > 0 && check.test[0] !== 'NONE';
  return typeof check.test === 'string' && check.test.trim() !== '' && check.test.trim() !== 'NONE';
};

/** A service that runs once to completion is healthy by succeeding, not by staying up. */
const isOneShot = (name: string, services: Record<string, Service>): boolean => {
  if (services[name]?.restart !== 'no') return false;
  return Object.values(services).some(
    (other) => other.depends_on?.[name]?.condition === 'service_completed_successfully',
  );
};

const UNITS: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 };

const durationMs = (value: unknown, fallback = 0): number => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return fallback;
  const found = [...value.matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h)/g)];
  if (!found.length) return fallback;
  return found.reduce((sum, match) => sum + Number(match[1]) * (UNITS[match[2] ?? ''] ?? 0), 0);
};

const healthWindowMs = (check: Healthcheck): number => {
  const retries = typeof check.retries === 'number' ? check.retries : 3;
  return durationMs(check.start_period, 0) + durationMs(check.interval, 30_000) * retries;
};

const unitOf = (suffix: string | undefined): number => {
  switch ((suffix ?? '').toLowerCase()) {
    case 'g':
      return 1024 ** 3;
    case 'm':
      return 1024 ** 2;
    case 'k':
      return 1024;
    default:
      return 1;
  }
};

const parseMemory = (raw: string): number => {
  if (/^\d+$/.test(raw)) return Number(raw);
  const found = /^(\d+(?:\.\d+)?)([kmg])?b?$/i.exec(raw);
  return found ? Number(found[1]) * unitOf(found[2]) : 0;
};

const memoryBytes = (service: Service): number => {
  const raw = service.mem_limit ?? service.deploy?.resources?.limits?.memory;
  if (typeof raw === 'number') return raw;
  return typeof raw === 'string' ? parseMemory(raw.trim()) : 0;
};

const tagOf = (image: string): string => {
  if (/@sha256:[0-9a-f]{64}$/i.test(image)) return 'sha256';
  const last = image.split('/').at(-1) ?? '';
  const at = last.indexOf(':');
  return at < 0 ? '' : last.slice(at + 1);
};

const isFixedImage = (image: string | undefined): boolean => {
  if (!image || image.includes('$')) return false;
  const tag = tagOf(image);
  return tag !== '' && tag !== 'latest';
};

const totalMemory = (services: Record<string, Service>): number =>
  Object.values(services).reduce((sum, service) => sum + memoryBytes(service), 0);

describe('OPS-2', () => {
  it('passes docker compose config with deploy/.env.example', () => {
    const ran = runCompose();
    expect(ran.status, `${ran.stderr}${ran.stdout}${ran.error ? ran.error.message : ''}`).toBe(0);
  });

  it('has every service this server runs', () => {
    expect(Object.keys(servicesOf())).toEqual(expect.arrayContaining(SERVICES));
  });

  it('gives every long-running service an active health check', () => {
    const services = servicesOf();
    const faults = Object.entries(services)
      .filter(([name, service]) => !isOneShot(name, services) && !hasActiveHealthcheck(service))
      .map(([name]) => `${name} has no active health check`);
    expect(faults).toEqual([]);
  });

  it('lets every health check report within 90 seconds', () => {
    const faults = Object.entries(servicesOf())
      .filter(([, service]) => hasActiveHealthcheck(service))
      .filter(([, service]) => healthWindowMs(service.healthcheck ?? {}) > NINETY_SECONDS)
      .map(([name, service]) => `${name} takes ${healthWindowMs(service.healthcheck ?? {})} ms to report`);
    expect(faults).toEqual([]);
  });

  it('gives every service a memory limit', () => {
    const faults = Object.entries(servicesOf())
      .filter(([, service]) => memoryBytes(service) <= 0)
      .map(([name]) => `${name} has no memory limit`);
    expect(faults).toEqual([]);
  });

  it("adds the memory limits up to less than the server's 8 GB", () => {
    const total = totalMemory(servicesOf());
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(SERVER_BYTES);
  });

  it('pins every service to a fixed image version', () => {
    const faults = Object.entries(servicesOf())
      .filter(([, service]) => !isFixedImage(service.image))
      .map(([name, service]) => `${name} uses ${service.image ?? 'no image'}`);
    expect(faults).toEqual([]);
  });
});
