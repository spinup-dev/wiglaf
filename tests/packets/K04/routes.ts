// The routes of SPEC.md 5.2 that are K04's, each with one right request and the status that the table gives it.
import { createHash } from 'node:crypto';
import type { Answer, Sent } from './http.ts';
import { agentOf, LANTERN } from './people.ts';
import { type Api, PAGE } from './world.ts';

export interface RouteCase {
  name: string;
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  sent: Sent;
  status: number;
  /** It takes a body of JSON, whose fields are known. */
  takesJson: boolean;
  /** Nothing of a person is in the answer. */
  isPublic?: true;
}

export const IN_LANTERN = `/api/v1/workspaces/${LANTERN}`;
/** What `...` stands for in the table, for Meera. */
export const IN_AGENT = `${IN_LANTERN}/agents/${agentOf('meera')}`;
export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]),
  Buffer.from('IHDR'),
  Buffer.alloc(40),
]);
export const fileOf = (name: string, type: string, body: Sent['body']): Sent => ({
  headers: { 'content-type': type, 'x-file-name': encodeURIComponent(name) },
  body,
});
export const hashOf = (body: string | Uint8Array): string => createHash('sha256').update(body).digest('hex');

/** The field of an answer's JSON, whatever it is. */
export const fieldOf = (answer: Answer, name: string): unknown =>
  typeof answer.json === 'object' && answer.json !== null ? (answer.json as Record<string, unknown>)[name] : undefined;
export const codeOf = (answer: Answer): unknown => (fieldOf(answer, 'error') as { code?: unknown } | undefined)?.code;

/** Makes a turn, two cards and a sign-in that began, and then says what can be asked of each route. */
export const routeCases = async (api: Api): Promise<RouteCase[]> => {
  const turn = fieldOf(await api.ask('POST', `${IN_AGENT}/turns`, { body: { text: 'Look for a venue' } }), 'turnId');
  await api.press('test.post', { text: 'one' });
  await api.press('test.post', { text: 'two' });
  const [first, second] = api.cards;
  const way = await api.ask('POST', `${IN_LANTERN}/connections/google/start`, { body: {} });
  const url = String(fieldOf(way, 'url') ?? 'https://x.example');
  const state = new URL(url).searchParams.get('state') ?? '';
  // The browser that began it, with whatever it was given to keep.
  const cookie = ['session=meera', ...[way.headers['set-cookie'] ?? []].flat().map((line) => line.split(';')[0])].join(
    '; ',
  );
  const json = (name: string, path: string, status: number, body: unknown): RouteCase => ({
    ...{ name, method: 'POST', path, sent: { body }, status, takesJson: true },
  });
  return [
    json('a command', `${IN_LANTERN}/commands/test.look`, 200, { input: { text: 'hello' } }),
    json('a token for actors', `${IN_LANTERN}/actor-token`, 200, { actors: [] }),
    json('a message', `${IN_AGENT}/turns`, 202, { text: 'And a second one' }),
    json('stopping', `${IN_AGENT}/turns/${turn}/abort`, 200, {}),
    json('what happened', `${IN_AGENT}/turns/${turn}/reconcile`, 200, { resolution: 'it_did_not' }),
    {
      ...{ name: 'a card', method: 'GET', path: `${IN_AGENT}/approvals/${first?.id}` },
      sent: {},
      status: 200,
      takesJson: false,
    },
    json('a no', `${IN_AGENT}/approvals/${first?.id}/decide`, 200, { decision: 'deny', argsHash: first?.argsHash }),
    json('an edit', `${IN_AGENT}/approvals/${second?.id}/revise`, 201, { args: { text: 'three' } }),
    {
      ...{ name: 'a file', method: 'GET', path: `${IN_AGENT}/artifacts/${PAGE}` },
      sent: {},
      status: 200,
      takesJson: false,
    },
    {
      ...{ name: 'saving a file', method: 'PUT', path: `${IN_AGENT}/artifacts/${PAGE}`, status: 200, takesJson: false },
      sent: {
        headers: { 'if-match': `"${hashOf('<h1>Plan</h1>')}"`, 'content-type': 'text/html' },
        body: '<h1>Plan B</h1>',
      },
    },
    {
      ...{ name: 'an upload', method: 'POST', path: `${IN_LANTERN}/uploads`, status: 201, takesJson: false },
      sent: fileOf('logo.png', 'image/png', PNG),
    },
    json('signing in to an app', `${IN_LANTERN}/connections/slack/start`, 200, {}),
    {
      ...{ name: 'the way back from an app', method: 'GET', status: 302, takesJson: false },
      ...{ path: `/oauth/google/return?state=${encodeURIComponent(state)}&code=a-code`, sent: { headers: { cookie } } },
    },
    {
      ...{ name: 'the OpenAPI file', method: 'GET', path: '/api/v1/openapi.json', sent: {}, status: 200 },
      ...{ takesJson: false, isPublic: true },
    },
  ];
};
