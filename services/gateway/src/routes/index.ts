// The API of SPEC.md 5.2. Each route is one line here, and its work is in a file of its own.
import { type Context, Hono } from 'hono';
import { Entrance, type Visit } from '../middleware/entrance.ts';
import { createLimits } from '../middleware/index.ts';
import { Journal, type Trail } from '../middleware/journal.ts';
import type { ApiNeeds } from '../middleware/needs.ts';
import { Once } from '../middleware/once.ts';
import { Presses } from '../middleware/presses.ts';
import { type Answer, ok, refusalOf } from '../middleware/refusals.ts';
import { secured } from '../middleware/security-headers.ts';
import { FILES_AT_ONCE, Turnstile } from '../middleware/turnstile.ts';
import { TokenDoor } from './actor-token.ts';
import { ArtifactDoor } from './artifacts.ts';
import { CommandDoor } from './commands.ts';
import { ConnectionDoor } from './connections.ts';
import { MessageDoor } from './messages.ts';
import { openApi } from './open-api/index.ts';
import { UploadDoor } from './uploads/index.ts';

export type { ApiNeeds } from '../middleware/needs.ts';

type Work = (visit: Visit) => Promise<Answer<Response>>;
type Routes = Readonly<Record<string, Work>>;

const IN = '/api/v1/workspaces/:ws';
const ON = `${IN}/agents/:a`;
/** Everyone may read it, and it changes only with a new version of the program. */
const PUBLIC = { 'cache-control': 'public, max-age=300' };

const routesOf = (needs: ApiNeeds, journal: Journal): Routes => {
  const entrance = new Entrance(needs, new Presses(needs.limits ?? createLimits(needs), needs.clock));
  const once = new Once(needs.keys, journal);
  const files = { entrance, once, turnstile: new Turnstile(FILES_AT_ONCE) };
  const messages = new MessageDoor(needs, entrance);
  const artifacts = new ArtifactDoor(needs, files);
  const connections = new ConnectionDoor(needs, { entrance, once, journal });
  const commands = new CommandDoor(needs, entrance);
  const tokens = new TokenDoor(needs, entrance);
  const uploads = new UploadDoor(needs, files);
  return {
    [`POST ${IN}/commands/:id`]: (visit) => commands.run(visit),
    [`POST ${IN}/actor-token`]: (visit) => tokens.run(visit),
    [`POST ${IN}/uploads`]: (visit) => uploads.run(visit),
    [`POST ${IN}/connections/:provider/start`]: (visit) => connections.start(visit),
    [`POST ${ON}/turns`]: (visit) => messages.tell(visit, 'send_turn'),
    [`POST ${ON}/turns/:id/abort`]: (visit) => messages.tell(visit, 'abort_turn'),
    [`POST ${ON}/turns/:id/reconcile`]: (visit) => messages.tell(visit, 'reconcile'),
    [`GET ${ON}/approvals/:id`]: (visit) => messages.card(visit),
    [`POST ${ON}/approvals/:id/decide`]: (visit) => messages.tell(visit, 'decide_approval'),
    [`POST ${ON}/approvals/:id/revise`]: (visit) => messages.tell(visit, 'revise_approval'),
    [`GET ${ON}/artifacts/:id`]: (visit) => artifacts.read(visit),
    [`PUT ${ON}/artifacts/:id`]: (visit) => artifacts.save(visit),
    'GET /api/v1/openapi.json': async () => ok(Response.json(openApi(), { headers: PUBLIC })),
    'GET /oauth/:provider/return': async (visit) => ok(await connections.back(visit)),
  };
};

/** Whatever becomes of it, the person gets an answer, and the details go to the log. */
const answered =
  (journal: Journal, route: string, work: Work) =>
  async (c: Context): Promise<Response> => {
    const trail: Trail = { route };
    const visit: Visit = { c, trail };
    try {
      const done = await work(visit);
      if (done.ok) return done.value;
      visit.uncount?.();
      journal.refused(trail, done.error);
      return refusalOf(done.error);
    } catch (why) {
      visit.uncount?.();
      journal.broke(trail, why);
      return refusalOf({ code: 'INTERNAL', detail: '' });
    }
  };

export const createApi = (needs: ApiNeeds): { fetch(request: Request): Promise<Response> } => {
  const journal = new Journal(needs);
  const app = new Hono();
  for (const [route, work] of Object.entries(routesOf(needs, journal))) {
    const [method = '', path = ''] = route.split(' ');
    app.on(method, path, answered(journal, route, work));
  }
  app.notFound(() => refusalOf({ code: 'NOT_FOUND', detail: '' }));
  return { fetch: async (request) => secured(await app.fetch(request)) };
};
