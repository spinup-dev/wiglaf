// Builds apps/web once for a run, and serves it on localhost as the Caddyfile does: gzip, its headers, and index.html for every address.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { isAlive, OUT } from './turn.ts';

/** FAKES=on, and FAKES=off as in deploy/single/compose.yaml. */
export type Mode = 'on' | 'off';
const ROOT = join(import.meta.dirname, '../../..');
const WEB = join(ROOT, 'apps/web');

/** Of an earlier run. Its app is an old one. */
const forgetOld = (): void => {
  for (const name of readdirSync(OUT)) {
    const pid = Number(/^app-(\d+)-/.exec(name)?.[1]);
    if (pid && !isAlive(pid)) rmSync(join(OUT, name), { recursive: true, force: true });
  }
};
/** Every worker of a run has the same parent, so they share one build. Only who has the turn comes here. */
export const buildApp = async (mode: Mode): Promise<string> => {
  if (!existsSync(join(WEB, 'vite.config.ts'))) throw new Error('not built: W01. There is no apps/web/vite.config.ts');
  const files = join(OUT, `app-${process.ppid}-${mode}`);
  const done = `${files}.done`;
  if (existsSync(done)) return files;
  mkdirSync(OUT, { recursive: true });
  forgetOld();
  const args = ['build', '--outDir', files, '--emptyOutDir'];
  const env = { ...process.env, FAKES: mode, NODE_ENV: 'production' };
  await promisify(execFile)(join(ROOT, 'node_modules/.bin/vite'), args, { cwd: WEB, env }).catch((fault) => {
    // Its first lines say what is wrong. The rest is where in Vite.
    throw new Error(`apps/web doesn't build with FAKES=${mode}: ${String(fault.stderr).slice(0, 800)}`);
  });
  writeFileSync(done, '');
  return files;
};

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
/** Packed already. */
const AS_IT_IS = new Set(['.png', '.ico', '.woff2']);
/** The one that F12 tests. The places that only a real server has a name for are left out. */
const policy = (): string => {
  const caddy = readFileSync(join(ROOT, 'deploy/single/Caddyfile'), 'utf8');
  const found = /Content-Security-Policy "([^"]+)"/.exec(caddy)?.[1];
  if (!found) throw new Error('deploy/single/Caddyfile has no Content-Security-Policy');
  return found.replaceAll(/ [^\s;]*\{\$\w+\}[^\s;]*/g, '');
};
/** What the gateway answers in production. Here nobody does. */
const IS_API = /^\/(api|oauth|hooks|socket|companion|health)(\/|$)/;

/** A file, or index.html for the address of a page. */
const fileFor = (files: string, path: string): string => {
  const wanted = join(files, path);
  return extname(path) && existsSync(wanted) ? wanted : join(files, 'index.html');
};
const answerFrom = (files: string): Server => {
  const csp = policy();
  return createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname));
    if (IS_API.test(path)) {
      response.writeHead(503).end();
      return;
    }
    const file = fileFor(files, path);
    const kind = extname(file);
    const body = readFileSync(file);
    const isPacked = !AS_IT_IS.has(kind);
    response.writeHead(200, {
      'content-type': TYPES[kind] ?? 'application/octet-stream',
      'content-security-policy': csp,
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-cache',
      ...(isPacked ? { 'content-encoding': 'gzip' } : {}),
    });
    response.end(isPacked ? gzipSync(body) : body);
  });
};

export const serveApp = async (mode: Mode): Promise<{ origin: string; close(): Promise<void> }> => {
  const server = answerFrom(await buildApp(mode));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const close = (): Promise<void> =>
    new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    });
  return { origin: `http://localhost:${(server.address() as AddressInfo).port}`, close };
};
