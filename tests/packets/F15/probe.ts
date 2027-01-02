// Starting and stopping the real program processes, probing their HTTP doors without global fetch
// (the repo's lint keeps fetch in packages/net-guard), and small fake servers for the needs.
import { type ChildProcess, spawn } from 'node:child_process';
import { createServer as createHttpServer, request as httpRequest, type Server } from 'node:http';
import { createServer as createNetServer, type Socket } from 'node:net';
import { afterAll } from 'vitest';
import { HERE } from './built.ts';

export interface Probe {
  status: number;
  body: string;
}

export interface ProgramHandle {
  child: ChildProcess;
  port: number;
  logs: () => string;
  stop: (graceMs?: number) => Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

const children = new Set<ChildProcess>();

afterAll(() => {
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
  children.clear();
});

export const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });

/** One HTTP GET that never throws: a refused connection is status 0 so callers can poll. */
export const probe = (port: number, path: string, timeoutMs = 2_500): Promise<Probe> =>
  new Promise((resolve) => {
    const req = httpRequest(
      { host: '127.0.0.1', port, path, method: 'GET', headers: { connection: 'close' } },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          body = `${body}${chunk}`.slice(-20_000);
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );
    req.on('error', (error: Error & { code?: string }) => resolve({ status: 0, body: error.message }));
    req.setTimeout(timeoutMs, () => req.destroy(new Error('probe timeout')));
    req.end();
  });

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface WaitForOptions {
  want: (probe: Probe) => boolean;
  timeoutMs: number;
  logs?: () => string;
  label?: string;
}

/** Polls a door until the probe satisfies `want`, or throws with the last answer and the program logs. */
export async function waitForProbe(port: number, path: string, options: WaitForOptions): Promise<Probe> {
  const { want, timeoutMs, logs, label } = options;
  const deadline = Date.now() + timeoutMs;
  let last: Probe = { status: 0, body: 'no answer' };
  while (Date.now() < deadline) {
    last = await probe(port, path);
    if (want(last)) return last;
    await sleep(250);
  }
  throw new Error(
    `${label ?? path} on port ${port} did not reach the wanted state in ${timeoutMs} ms; ` +
      `last status ${last.status}: ${last.body.slice(0, 500)}\n${logs?.().slice(-3000) ?? ''}`,
  );
}

/** A dependency that answers every path, and can disappear and come back on the same port. */
export class FakeNeed {
  readonly name: string;
  private server: Server | undefined;
  private sockets = new Set<Socket>();
  port = 0;

  constructor(name: string) {
    this.name = name;
  }

  get url(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  /** Rivet's endpoint carries its admin token in the URL userinfo. */
  credentialUrl(token = 'f15-rivet-token'): string {
    return this.url.replace('http://', `http://default:${token}@`);
  }

  async start(): Promise<void> {
    const server = createHttpServer((req, res) => {
      req.resume();
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', service: this.name, version: 'v2.10.0' }));
      });
    });
    server.on('connection', (socket) => {
      this.sockets.add(socket);
      socket.once('close', () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    this.server = server;
    const address = server.address();
    this.port = typeof address === 'object' && address ? address.port : 0;
  }

  async down(): Promise<void> {
    for (const socket of this.sockets) socket.destroy();
    this.sockets.clear();
    await new Promise<void>((resolve) => {
      if (!this.server) return resolve();
      this.server.close(() => resolve());
    });
    this.server = undefined;
  }

  async up(): Promise<void> {
    if (this.server) return;
    await this.startOn(this.port);
  }

  private async startOn(port: number): Promise<void> {
    const server = createHttpServer((req, res) => {
      req.resume();
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', service: this.name }));
      });
    });
    server.on('connection', (socket) => {
      this.sockets.add(socket);
      socket.once('close', () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', () => resolve());
    });
    this.server = server;
    this.port = port;
  }
}

/** Starts one program entry (TypeScript source on Node 24 stripping, or built dist/*.js). */
export function startProgram(entry: string, env: NodeJS.ProcessEnv, port: number): ProgramHandle {
  const child = spawn(process.execPath, [entry], {
    cwd: HERE,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  let logs = '';
  const keep = (chunk: Buffer | string): void => {
    logs = `${logs}${chunk.toString()}`.slice(-16_000);
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
  child.once('exit', () => children.delete(child));

  const stop = (graceMs = 25_000): Promise<{ code: number | null; signal: NodeJS.Signals | null }> =>
    new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) {
        resolve({ code: child.exitCode, signal: child.signalCode });
        return;
      }
      const timer = setTimeout(() => child.kill('SIGKILL'), graceMs);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        resolve({ code, signal });
      });
      child.kill('SIGTERM');
    });

  return { child, port, logs: () => logs, stop };
}
