// OPS-9 "images": each program ships a Dockerfile pinned to the stack's node image, running the
// same entry the process tests start, and deploy/single/compose.yaml points its health check at
// /ready on the program's PORT and runs the gateway's migrate artifact once.
import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { COMPOSE_FILE, dockerfilePath, type ProgramSpec, stackImages } from './built.ts';

const escapeRe = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function imageContract(program: ProgramSpec): void {
  // Without its comments, in which anything may stand.
  const dockerfile = readFileSync(dockerfilePath(program), 'utf8').replace(/^\s*#.*$/gm, '');
  const nodeImage = stackImages().node;

  expect(dockerfile, `FROM node:${nodeImage} (build/stack.json images.node)`).toMatch(
    new RegExp(`^FROM\\s+(?:--\\S+\\s+)*node:${escapeRe(nodeImage)}(?:\\s|$)`, 'm'),
  );
  expect(dockerfile, 'the image starts main as a list, so that the stop signal reaches node').toMatch(
    /^CMD\s+\[\s*"node"\s*,(?:.*,)?\s*"dist\/main\.js"\s*\]/m,
  );
  expect(dockerfile, 'an ENTRYPOINT of node would break the migrate command of compose.yaml').not.toMatch(
    /^ENTRYPOINT\b.*\bnode\b/m,
  );
  expect(dockerfile, 'the image declares its PORT').toMatch(new RegExp(`^EXPOSE\\s+${program.port}\\b`, 'm'));
  if (program.id === 'gateway') {
    expect(dockerfile, 'the gateway image also carries the one-shot migrate command').toMatch(/\bmigrate\.[jt]s\b/);
    expect(dockerfile, 'and the SQL it runs').toMatch(/contracts\/postgres/);
  }
}

/** The ports and paths the running tests use are the ones deploy/single/compose.yaml already pins. */
export function composeWiringContract(program: ProgramSpec): void {
  const compose = readFileSync(COMPOSE_FILE, 'utf8');

  expect(compose, `${program.id} health check hits /ready on ${program.port}`).toContain(
    `http://127.0.0.1:${program.port}/ready`,
  );
  expect(compose, `${program.id} gets PORT ${program.port}`).toContain(`PORT: "${program.port}"`);
  expect(compose, `${program.id} has a stop grace period`).toMatch(
    new RegExp(`^  ${program.id}:[\\s\\S]*?stop_grace_period:`, 'm'),
  );

  if (program.id === 'gateway') {
    expect(compose, 'the migrate service runs node dist/migrate.js').toContain('node", "dist/migrate.js');
    expect(compose, 'migrate connects as the owner').toContain('app_owner:${POSTGRES_OWNER_PASSWORD');
    expect(compose, 'migrate receives the app_web password').toContain('APP_WEB_PASSWORD:');
    expect(compose, 'the programs connect as app_web').toContain('app_web:${POSTGRES_APP_PASSWORD');
  }
}
