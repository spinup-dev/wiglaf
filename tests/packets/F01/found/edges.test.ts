// STK-1, STK-5, SHP-3 and section 3.3, on the stack and the search. These are cases the first repair did not cover.
//   tools/repo/stack.ts lockFaults  reads only the first `importers:` block, and pnpm 12 writes the catalogs between two of them
//   tools/repo/stack.ts crateLockFaults  says nothing when Cargo.lock is missing though a crate exists
//   tools/repo/stack.ts imageFaults  scans only names that begin with Dockerfile, so a compose build with `dockerfile: release.Dockerfile` is missed
//   tools/repo/images.ts IMAGE, argsIn  reads one line of a scalar, one ARG scope, and no YAML anchor or block value
//   tools/repo/server.ts STARTS  looks only at .ts and .tsx, so an ESM server entry is never followed to React
//   tools/find.ts inCode  lists what the door says itself, so `export *` hides every name behind it
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { greenRepo, HERE, Repo } from '../help.ts';
import { layered } from '../layers.ts';

const compose = 'deploy/single/compose.yaml';
const docker = 'services/gateway/Dockerfile';
const approved = (): Repo =>
  greenRepo().swap('build/stack.json', '"images": {}', '"images": { "node": "26.15.1-slim" }');
const OK = 'node:26.15.1-slim';

// The shape pnpm 12.31.0 writes: one importers block for the package manager, then catalogs, then the work's own importers.
const LOCK = `lockfileVersion: '9.0'

importers:

  .:
    configDependencies: {}
    packageManagerDependencies:
      pnpm:
        specifier: 12.31.0
        version: 12.31.0

catalogs:
  server:
    zod:
      specifier: 4.6.6
      version: 4.6.6

importers:

  .:
    dependencies:
      zod:
        specifier: catalog:server
        version: 4.6.6
`;

describe('check:stack looks where pnpm and Docker really write', () => {
  it('reads the catalogs of a pnpm 12 lockfile, which stand between two importers blocks', () => {
    const said = approved().write({ 'pnpm-lock.yaml': LOCK }).tool('stack');
    expect(said.ok).toBe(false);
    expect(said.out).toContain('pnpm-lock.yaml');
    expect(said.out).toContain('zod');
  });

  it('asks for Cargo.lock when a crate exists', () => {
    const said = approved().remove('Cargo.lock').tool('stack');
    expect(said.ok).toBe(false);
    expect(said.out).toContain('Cargo.lock');
  });

  it('checks the Dockerfile that compose names with its own filename', () => {
    const said = approved()
      .write({
        [compose]:
          'services:\n  gateway:\n    build:\n      context: ../../services/gateway\n      dockerfile: release.Dockerfile\n',
        'services/gateway/release.Dockerfile': 'FROM node:20\n',
      })
      .tool('stack');
    expect(said.ok).toBe(false);
    expect(said.out).toContain('node');
  });
});

describe('a valid Compose or Dockerfile is not refused', () => {
  it.each([
    ['a folded block value', `services:\n  web:\n    image: >-\n      ${OK}\n`],
    ['a literal block value', `services:\n  web:\n    image: |-\n      ${OK}\n`],
  ])('leaves an image written as %s alone', (_, body) => {
    const said = approved()
      .write({ [compose]: body })
      .tool('stack');
    expect(said.ok, said.out).toBe(true);
  });

  it('follows an image given through a YAML anchor', () => {
    const body = `x-image: &base ${OK}\nservices:\n  web:\n    image: *base\n`;
    const said = approved()
      .write({ [compose]: body })
      .tool('stack');
    expect(said.ok, said.out).toBe(true);
  });

  it('leaves an environment variable called image alone', () => {
    const body = `services:\n  web:\n    image: ${OK}\n    environment:\n      image: cover.png\n`;
    const said = approved()
      .write({ [compose]: body })
      .tool('stack');
    expect(said.ok, said.out).toBe(true);
  });

  it('reads a FROM that Docker joins over two lines', () => {
    const said = approved()
      .write({ [docker]: `FROM \\\n  ${OK}\n` })
      .tool('stack');
    expect(said.ok, said.out).toBe(true);
  });
});

describe('a version hidden in a Dockerfile', () => {
  it('keeps an ARG that stands after FROM out of the FROM above it', () => {
    // Docker uses node:20: an ARG declared inside a stage is not the global ARG that FROM expands.
    const body = `ARG BASE=node:20\nFROM \${BASE}\nARG BASE=scratch\n`;
    const said = approved()
      .write({ [docker]: body })
      .tool('stack');
    expect(said.ok).toBe(false);
    expect(said.out).toContain(docker);
  });

  it('reads a Dockerfile that begins with a UTF-8 byte order mark', () => {
    // Docker 29.8.2 builds this file; the check:stack the first repair left passes over it.
    const said = approved()
      .write({ [docker]: '\uFEFFFROM node:20\n' })
      .tool('stack');
    expect(said.ok).toBe(false);
    expect(said.out).toContain(docker);
  });
});

describe('SHP-3, from an ESM entry', () => {
  it.each(['.mts', '.mjs', '.js'])('follows the imports of a server file called %s', (ending) => {
    const entry = `services/gateway/src/report${ending}`;
    const said = layered({ [entry]: "export { chart } from 'react-chart';\n" }).tool('layers');
    expect(said.out).toContain(`The server reaches React: ${entry}`);
    expect(said.ok).toBe(false);
  });
});

describe('pnpm find, through a door that passes another module on', () => {
  it.each([
    [
      'one module',
      {
        'packages/memory/index.ts': "export * from './notes.ts';\n",
        'packages/memory/notes.ts': 'export const browseNotes = (): string[] => [];\n',
      },
    ],
    [
      'two modules',
      {
        'packages/memory/index.ts': "export * from './notes.ts';\n",
        'packages/memory/notes.ts': "export * from './more.ts';\n",
        'packages/memory/more.ts': 'export const browseNotes = (): string[] => [];\n',
      },
    ],
  ] as const)('finds a public name through %s', (_, files) => {
    const repo = new Repo(files).take('design/parts.json', 'design/motion.json', 'design/icons.json');
    const said = repo.program('node', join(HERE, 'tools/find.ts'), 'browseNotes');
    expect(said.ok).toBe(true);
    expect(said.out).toMatch(/^browseNotes\s+packages\/memory\/index\.ts$/m);
  });
});
