// What the tests of F02 ask for, and where they find it.
//
// The door of packages/protocol gives everything that contracts/protocol/index.ts gives, and beside it:
//   schemas.server, schemas.client    The same Zod schemas twice: one refuses a field it doesn't know, one passes over it. Each is named after its type:
//                                     ClientCommand, ServerEvent, ScreenPart, GatewayMessage, CompanionMessage, ToExtension, FromExtension.
//                                     And commands, by id: { 'tasks.get': { input, output }, ... }
//   canonicalize(value), argsHash(tool, toolVersion, args)    as contracts/protocol/README.md says
//   jsonSchema()                      The JSON Schema of today's shapes, as plain data
//   brokenShapes(last, now)           Compares two of those. One line for each thing that did more than add, and it names the field, the word or the message.
//                                     An empty list when everything that was there still is
// packages/protocol/releases/1.json, 2.json and so on hold the JSON Schema of each release. The highest number is the last one.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CommandId } from '../../../contracts/protocol/commands.ts';

export const HERE = join(import.meta.dirname, '../../..');
export const PROTOCOL = 'packages/protocol';

export type Schema = { safeParse(value: unknown): { success: boolean; data?: unknown } };
export type MessageName =
  | 'ClientCommand'
  | 'ServerEvent'
  | 'ScreenPart'
  | 'GatewayMessage'
  | 'CompanionMessage'
  | 'ToExtension'
  | 'FromExtension';
export type Side = 'server' | 'client';
export const SIDES: readonly Side[] = ['server', 'client'];
export type Schemas = Record<MessageName, Schema> & { commands: Record<CommandId, { input: Schema; output: Schema }> };
type Protocol = {
  schemas: Record<Side, Schemas>;
  canonicalize(value: unknown): string;
  argsHash(tool: string, toolVersion: string, args: unknown): string | Promise<string>;
  jsonSchema(): unknown;
  brokenShapes(last: unknown, now: unknown): readonly string[];
};

const notBuilt = (what: string): Error => new Error(`not built: F02. ${what}`);

const fromManifest = (folder: string): string[] => {
  const path = join(HERE, folder, 'package.json');
  if (!existsSync(path)) return [];
  const { exports } = JSON.parse(readFileSync(path, 'utf8')) as { exports?: string | Record<string, unknown> };
  const door = typeof exports === 'object' ? exports['.'] : exports;
  return typeof door === 'string' ? [join(folder, door)] : [];
};
/** The file that is the front door of a folder: what its package.json says, or else its index.ts. */
export const doorOf = (folder: string): string => {
  const ways = [...fromManifest(folder), `${folder}/index.ts`, `${folder}/src/index.ts`];
  const found = ways.find((path) => existsSync(join(HERE, path)));
  if (!found) throw notBuilt(`There is no ${folder}/src/index.ts`);
  return join(HERE, found);
};
export const openDoor = async (folder: string): Promise<Record<string, unknown>> =>
  (await import(/* @vite-ignore */ pathToFileURL(doorOf(folder)).href)) as Record<string, unknown>;
/** One thing that the door of packages/protocol gives. */
export const protocol = async <K extends keyof Protocol>(name: K): Promise<Protocol[K]> => {
  const found = (await openDoor(PROTOCOL)) as Partial<Protocol>;
  const thing = found[name];
  if (thing === undefined) throw notBuilt(`The door of ${PROTOCOL} gives no ${name}`);
  return thing;
};
export const schemaOf = async (side: Side, name: MessageName): Promise<Schema> => {
  const schema = (await protocol('schemas'))[side]?.[name];
  if (!schema) throw notBuilt(`schemas.${side} has no ${name}`);
  return schema;
};

/** What the compiler says to each of these files, with the settings of this repo. A file it has nothing against gets an empty list. */
export const compile = <F extends string>(files: Record<F, string>): Record<F, string[]> => {
  const folder = mkdtempSync(join(tmpdir(), 'types-f02-'));
  const names = Object.keys(files) as F[];
  try {
    for (const name of names) writeFileSync(join(folder, `${name}.ts`), files[name]);
    const settings = {
      extends: join(HERE, 'tsconfig.json'),
      compilerOptions: { typeRoots: [join(HERE, 'node_modules/@types')] },
      files: names.map((name) => `${name}.ts`),
      include: [],
    };
    writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify(settings));
    const ran = spawnSync(join(HERE, 'node_modules/.bin/tsc'), ['-p', folder, '--pretty', 'false'], {
      cwd: folder,
      encoding: 'utf8',
    });
    const lines = `${ran.stdout}${ran.stderr}`.split('\n').filter((line) => /error TS\d+/.test(line));
    const said = names.map((name) => [name, lines.filter((line) => line.startsWith(`${name}.ts(`))] as const);
    const others = lines.filter((line) => !names.some((name) => line.startsWith(`${name}.ts(`)));
    if (others.length || (ran.status !== 0 && !lines.length))
      throw new Error(`The compiler stopped at something else: ${others.join('\n') || ran.error}`);
    return Object.fromEntries(said) as Record<F, string[]>;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};
