// The OpenAPI file, made from the same schemas that the routes check with. ../openapi.json is this, written down.
// After a change, write it anew from the top of the repo:
//   node -e "import('./services/gateway/src/routes/open-api/index.ts').then((m) => console.log(JSON.stringify(m.openApi())))" > openapi.tmp
//   mv openapi.tmp services/gateway/src/routes/openapi.json && pnpm exec biome format --write services/gateway/src/routes/openapi.json
import { COMMANDS, type CommandId, ERROR_STATUS, schemas } from '@app/protocol';
import { z } from 'zod';
import { tokenBody } from '../actor-token.ts';
import { startBody } from '../connections.ts';
import { TELLINGS } from '../messages.ts';
import { shared } from './shared-shapes.ts';

type Shape = Readonly<Record<string, unknown>>;
interface Told {
  readonly about: string;
  /** What goes in: a shape for JSON, or 'bytes' for the file itself. */
  readonly takes?: Shape | 'bytes';
  /** The right answers, by status. null: there is nothing to say about what's in it. */
  readonly gives: Readonly<Record<number, Shape | 'bytes' | null>>;
  /** What can go wrong here, beside what can go wrong everywhere. */
  readonly fails?: readonly number[];
  readonly headers?: readonly string[];
  readonly isPublic?: true;
}

const shapeOf = (schema: z.ZodType): Shape => {
  const { $schema: _, ...shape } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
  return shape;
};
/** An answer may get more fields later. The file says so, because a client has to pass over what it doesn't know. */
const answerShapeOf = (schema: z.ZodType): Shape => {
  const { $schema: _, ...shape } = z.toJSONSchema(schema, {
    ...{ io: 'output', unrepresentable: 'any' },
    override: ({ jsonSchema }) => {
      if (jsonSchema.properties) jsonSchema.additionalProperties = true;
    },
  });
  return shape;
};
const object = (properties: Shape, required = Object.keys(properties)): Shape => ({
  ...{ type: 'object', properties },
  ...(required.length && { required }),
});
const strict = (shape: Shape): Shape => ({ ...shape, additionalProperties: false });
const TEXT = { type: 'string' };
const NUMBER = { type: 'number' };
/** Named once, because every command has them. */
const SCHEMAS = {
  ActorKey: { type: 'array', items: TEXT, minItems: 3, maxItems: 3 },
  Waiting: object({ approvalId: TEXT }),
};
const KEY = ['Idempotency-Key'];
/** Any route can refuse, with any code of errors.ts. */
const ALWAYS = ['4XX', '5XX'];

const ON = '/workspaces/{ws}/agents/{a}';
const TABLE: Readonly<Record<string, Told>> = {
  'get /me': { about: 'The person, their workspaces, rights and settings', gives: { 200: object({}) } },
  'post /workspaces': { about: 'Make another workspace', headers: KEY, takes: object({}), gives: { 201: object({}) } },
  'get /invitations/{token}': { about: 'Who invites, and into what', gives: { 200: object({}) }, fails: [410] },
  'post /invitations/{token}': {
    ...{ about: 'Accept or decline it', headers: KEY, takes: object({}) },
    ...{ gives: { 200: object({}) }, fails: [410] },
  },
  'post /workspaces/{ws}/actor-token': {
    about: 'A 15-minute token for named actors',
    takes: shapeOf(tokenBody),
    gives: { 200: object({ token: TEXT, exp: NUMBER, actors: { type: 'array', items: TEXT } }) },
  },
  [`post ${ON}/turns`]: {
    ...{
      about: 'Send a message, or add to running work',
      headers: KEY,
      takes: shapeOf(TELLINGS.send_turn.rules.takes),
    },
    gives: { 202: object({ turnId: TEXT }) },
  },
  [`post ${ON}/turns/{id}/abort`]: {
    ...{ about: 'Stop', headers: KEY, takes: shapeOf(TELLINGS.abort_turn.rules.takes), gives: { 200: object({}) } },
  },
  [`post ${ON}/turns/{id}/reconcile`]: {
    ...{ about: 'Say what really happened', headers: KEY, takes: shapeOf(TELLINGS.reconcile.rules.takes) },
    gives: { 200: object({}) },
  },
  [`get ${ON}/approvals/{id}`]: {
    about: 'The whole card, fresh',
    gives: { 200: answerShapeOf(schemas.server.commands['approvals.get'].output) },
  },
  [`post ${ON}/approvals/{id}/decide`]: {
    ...{ about: 'Yes or no, to what was shown', headers: KEY, takes: shapeOf(TELLINGS.decide_approval.rules.takes) },
    ...{ gives: { 200: object({}) }, fails: [410] },
  },
  [`post ${ON}/approvals/{id}/revise`]: {
    ...{ about: 'Edit it, which makes a new card', headers: KEY, takes: shapeOf(TELLINGS.revise_approval.rules.takes) },
    gives: { 201: object({}) },
  },
  [`get ${ON}/artifacts/{id}`]: { about: 'Read a file', gives: { 200: 'bytes' } },
  [`put ${ON}/artifacts/{id}`]: {
    ...{ about: 'Save a file on what it was made from', headers: [...KEY, 'If-Match'], takes: 'bytes' },
    ...{ gives: { 200: object({ ref: TEXT, hash: TEXT, version: NUMBER }) }, fails: [409, 413] },
  },
  'post /workspaces/{ws}/uploads': {
    ...{ about: 'One file, up to 30 MB', headers: [...KEY, 'X-File-Name'], takes: 'bytes', fails: [413, 415] },
    gives: { 201: object({ ref: TEXT, name: TEXT, type: TEXT, bytes: NUMBER }) },
  },
  'post /workspaces/{ws}/speech': {
    ...{ about: 'Sound in, words out', headers: KEY, takes: 'bytes', gives: { 200: object({ text: TEXT }) } },
    fails: [413, 415],
  },
  'post /workspaces/{ws}/connections/{provider}/start': {
    ...{ about: 'Begin signing in to another app', headers: KEY, takes: shapeOf(startBody) },
    gives: { 200: object({ url: TEXT }) },
  },
  'get /openapi.json': { about: 'This list, for machines', gives: { 200: object({}) }, isPublic: true },
};

/** Nothing comes out of some commands. Their shape fits no value, and then there's no such field in the answer. */
const answerOf = (id: CommandId): Shape => {
  const output = answerShapeOf(schemas.server.commands[id].output);
  return object('not' in output ? {} : { output });
};
const commandOf = (id: CommandId): Told => {
  const { risk } = COMMANDS[id];
  const input = shapeOf(schemas.server.commands[id].input);
  return {
    about: risk,
    ...(risk !== 'read' && { headers: KEY }),
    takes: strict(object({ actorKey: { $ref: '#/components/schemas/ActorKey' }, input }, ['input'])),
    gives: { 200: answerOf(id), ...(risk === 'consequential' && { 202: { $ref: '#/components/schemas/Waiting' } }) },
  };
};

const contentOf = (shape: Shape | 'bytes'): Shape =>
  shape === 'bytes'
    ? { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
    : { 'application/json': { schema: shape } };
const IN_PATHS = ['ws', 'a', 'id', 'provider', 'token'];
const IN_HEADERS = ['Idempotency-Key', 'If-Match', 'X-File-Name'];
const parameters = (): Shape =>
  Object.fromEntries([
    ...IN_PATHS.map((name) => [name, { name, in: 'path', required: true, schema: TEXT }]),
    ...IN_HEADERS.map((name) => [name, { name, in: 'header', required: true, schema: TEXT }]),
  ]);
const parametersOf = (path: string, headers: readonly string[]): Shape[] =>
  [...path.matchAll(/\{(\w+)\}/g)]
    .map(([, name]) => name)
    .concat(headers)
    .map((name) => ({ $ref: `#/components/parameters/${name}` }));
const answersOf = ({ gives, fails = [], isPublic }: Told): Shape => ({
  ...Object.fromEntries((isPublic ? [] : [...fails, ...ALWAYS]).map((status) => [status, { $ref: REFUSED }])),
  ...Object.fromEntries(
    Object.entries(gives).map(([status, shape]) => [
      status,
      { description: 'Right', ...(shape && { content: contentOf(shape) }) },
    ]),
  ),
});
const operationOf = (path: string, told: Told): Shape => ({
  summary: told.about,
  parameters: parametersOf(path, told.headers ?? []),
  ...(told.takes && { requestBody: { required: true, content: contentOf(told.takes) } }),
  responses: answersOf(told),
  ...(told.isPublic && { security: [] }),
});

const REFUSED = '#/components/responses/Refused';
const refused = (): Shape => {
  const code = { type: 'string', enum: Object.keys(ERROR_STATUS) };
  const now = object({ hash: TEXT, url: TEXT }, ['hash']);
  const more = { retryAt: NUMBER, current: now, approvalId: TEXT, replacedBy: TEXT, cap: TEXT };
  const error = object({ code, ...more }, ['code']);
  return { description: 'A code of errors.ts, and what the person needs', content: contentOf(object({ error })) };
};

const pathsOf = (table: Readonly<Record<string, Told>>): Shape => {
  const paths: Record<string, Record<string, Shape>> = {};
  for (const [name, told] of Object.entries(table)) {
    const [method = '', path = ''] = name.split(' ');
    paths[path] = { ...paths[path], [method]: operationOf(path, told) };
  }
  return paths;
};
const made = (): Shape => {
  const ids = Object.keys(COMMANDS) as CommandId[];
  const commands = ids.map((id) => [`post /workspaces/{ws}/commands/${id}`, commandOf(id)] as const);
  const { paths, schemas: again } = shared(pathsOf({ ...TABLE, ...Object.fromEntries(commands) }));
  return {
    openapi: '3.1.0',
    info: { title: 'The API', version: '1' },
    servers: [{ url: '/api/v1' }],
    security: [{ session: [] }, { bearer: [] }],
    paths,
    components: {
      schemas: { ...SCHEMAS, ...again },
      parameters: parameters(),
      responses: { Refused: refused() },
      securitySchemes: {
        session: { type: 'apiKey', in: 'cookie', name: 'session' },
        bearer: { type: 'http', scheme: 'bearer' },
      },
    },
  };
};

let kept: Shape | undefined;
/** Made once, when somebody first asks for it. */
export const openApi = (): Shape => {
  kept ??= made();
  return kept;
};
