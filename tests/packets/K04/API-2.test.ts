// API-2 The OpenAPI file matches the code. Running this test is the rebuilding: what the code serves now, the file that's committed, and the contracts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMMANDS } from '../../../packages/protocol/src/index.ts';
import { HERE, notBuilt, ROUTES } from './built.ts';
import { type Document, openApiFaults, tableOf } from './open-api.ts';
import { ALL_IDS, givesNothing } from './samples.ts';
import { openApi } from './world.ts';

const committed = (): Document => {
  const path = join(HERE, ROUTES, 'openapi.json');
  if (!existsSync(path)) throw notBuilt(`There is no ${ROUTES}/openapi.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Document;
};
type Operation = {
  parameters?: unknown;
  requestBody?: { content: { 'application/json': { schema: Record<string, unknown> } } };
  responses: Record<string, unknown>;
};
/** What stands in the file for one command, wherever its address begins. */
const placeOf = (doc: Document, id: string): { methods: Record<string, Operation>; path: string } => {
  const path = Object.keys(doc.paths ?? {}).find((one) => one.endsWith(`/commands/${id}`)) ?? '';
  return { methods: (doc.paths?.[path] ?? {}) as Record<string, Operation>, path };
};

describe('API-2 the OpenAPI file', () => {
  it('is what the running code says', async () => {
    const api = await openApi();
    const served = await api.line.ask('GET', '/api/v1/openapi.json');
    expect(served.status).toBe(200);
    expect(served.json).toEqual(committed());
  });

  it('has every address of SPEC.md 5.2 with its answers, every command with its schemas, and nothing else', () => {
    expect(tableOf().rows.length).toBeGreaterThan(15);
    expect(openApiFaults(committed())).toEqual([]);
  });

  it('shows an empty answer for each command that returns nothing', () => {
    const doc = committed();
    const silent = ALL_IDS.filter(givesNothing);
    expect(silent.length).toBeGreaterThan(50);
    const faults = openApiFaults(doc).filter((fault) => silent.some((id) => fault.startsWith(`${id} `)));
    expect(faults).toEqual([]);
  });
});

describe('API-2 a difference fails', () => {
  const quiet = ALL_IDS.find((id) => givesNothing(id) && COMMANDS[id].risk === 'change') ?? 'welcome.finish';
  const postOf = (doc: Document, id: string): Operation => {
    const { post } = placeOf(doc, id).methods;
    if (!post) throw notBuilt(`The file has no ${id}`);
    return post;
  };
  const answer = (schema: unknown) => ({ description: 'x', content: { 'application/json': { schema } } });
  const PLANTED: [string, (doc: Document) => void][] = [
    ['a command that is gone', (doc) => delete doc.paths?.[placeOf(doc, 'tasks.list').path]],
    [
      'a command that nobody knows',
      (doc) => {
        const { path, methods } = placeOf(doc, 'tasks.list');
        Object.assign(doc.paths ?? {}, { [path.replace('tasks.list', 'tasks.lost')]: methods });
      },
    ],
    [
      'an address that is gone',
      (doc) => delete doc.paths?.[Object.keys(doc.paths).find((p) => p.endsWith('/turns')) ?? ''],
    ],
    ['an answer that is gone', (doc) => delete postOf(doc, 'mail.send').responses['202']],
    ['a key that nobody asks for', (doc) => void (postOf(doc, 'tasks.create').parameters = [])],
    [
      'another input',
      (doc) => {
        const schema = { type: 'object', properties: { input: { type: 'object' } }, required: ['input'] };
        postOf(doc, 'tasks.create').requestBody = answer({ ...schema, additionalProperties: false });
      },
    ],
    [
      'another output',
      (doc) => {
        const schema = { type: 'object', properties: { output: { type: 'string' } }, required: ['output'] };
        postOf(doc, 'tasks.get').responses['200'] = answer(schema);
      },
    ],
    [
      'an output where nothing comes out',
      (doc) => {
        const schema = { type: 'object', properties: { output: { type: 'object' } }, required: ['output'] };
        postOf(doc, quiet).responses['200'] = answer(schema);
      },
    ],
    [
      'an output that could be anything, where nothing comes out',
      (doc) => {
        postOf(doc, quiet).responses['200'] = answer({ type: 'object', properties: { output: {} } });
      },
    ],
  ];
  it.each(PLANTED)('%s', (_, plant) => {
    const doc = committed();
    const before = openApiFaults(doc).length;
    plant(doc);
    expect(openApiFaults(doc).length).toBeGreaterThan(before);
  });
});
