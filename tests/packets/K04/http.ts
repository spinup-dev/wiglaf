// The line between a test and the API: a real server on this machine, and a client that sends exactly what it's told.
import { Agent, createServer, type IncomingMessage, request, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import type { Api } from './built.ts';

const HOST = '127.0.0.1';

/** What came back, and what it said when it was JSON. */
export interface Answer {
  status: number;
  headers: Readonly<Record<string, string | string[] | undefined>>;
  bytes: Uint8Array;
  text: string;
  json: unknown;
}
export interface Sent {
  headers?: Readonly<Record<string, string>>;
  /** A text or bytes go as they are, a stream piece by piece, and anything else as JSON. */
  body?: unknown;
}
export interface Line {
  ask(method: string, path: string, sent?: Sent): Promise<Answer>;
  /** How many bytes of bodies the API has taken from the line. */
  taken(): number;
  close(): Promise<void>;
}

const headersOf = (incoming: IncomingMessage): Headers => {
  const headers = new Headers();
  for (let i = 0; i < incoming.rawHeaders.length; i += 2) {
    headers.append(incoming.rawHeaders[i] ?? '', incoming.rawHeaders[i + 1] ?? '');
  }
  return headers;
};

const reply = async (response: Response, to: ServerResponse): Promise<void> => {
  const headers: Record<string, string | string[]> = {};
  for (const [name, value] of response.headers) if (name !== 'set-cookie') headers[name] = value;
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers['set-cookie'] = cookies;
  to.writeHead(response.status, headers);
  if (response.body) for await (const piece of response.body) to.write(piece);
  to.end();
};

const serve = (api: Api, count: (bytes: number) => void): Server =>
  createServer((incoming, outgoing) => {
    const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD';
    const counted = async function* (): AsyncGenerator<Uint8Array> {
      // An API that stops reading still has to answer, so the line stays open.
      for await (const piece of incoming.iterator({ destroyOnReturn: false }) as AsyncIterable<Uint8Array>) {
        count(piece.length);
        yield piece;
      }
    };
    const answer = async (): Promise<Response> => {
      const { port } = incoming.socket.address() as AddressInfo;
      const asked = new Request(`http://${HOST}:${port}${incoming.url}`, {
        method: incoming.method ?? 'GET',
        headers: headersOf(incoming),
        ...(hasBody && { body: Readable.toWeb(Readable.from(counted())) as ReadableStream, duplex: 'half' }),
      } as RequestInit);
      return api.fetch(asked);
    };
    answer()
      // An error that gets out of the API is a fault of the API. The answer then has no code in it, and the test says so.
      .catch(() => new Response('The API threw', { status: 500 }))
      .then((response) => reply(response, outgoing))
      .catch(() => outgoing.destroy());
  });

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
const collected = async (incoming: IncomingMessage): Promise<Answer> => {
  const pieces: Uint8Array[] = [];
  for await (const piece of incoming) pieces.push(piece as Uint8Array);
  const bytes = Buffer.concat(pieces);
  const text = bytes.toString('utf8');
  return { status: incoming.statusCode ?? 0, headers: incoming.headers, bytes, text, json: parsed(text) };
};

const isPieces = (body: unknown): body is AsyncIterable<Uint8Array> =>
  typeof body === 'object' && body !== null && Symbol.asyncIterator in body;
const encoded = (body: unknown): Uint8Array => {
  if (body === undefined) return new Uint8Array();
  return body instanceof Uint8Array ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
};

/** One request. Its answer may come while the body is still going out, and then the rest stays here. */
const askOnce = (agent: Agent, port: number, sent: Sent & { method: string; path: string }): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const { method, path, body } = sent;
    const whole = isPieces(body) ? null : encoded(body);
    const length = whole?.length ? { 'content-length': String(whole.length) } : {};
    const out = request({ host: HOST, port, method, path, agent, headers: { ...sent.headers, ...length } });
    let isAnswered = false;
    out.on('response', (incoming) => {
      isAnswered = true;
      collected(incoming).then(resolve, reject);
    });
    out.on('error', (why) => isAnswered || reject(why));
    if (isPieces(body)) {
      const pieces = Readable.from(body);
      out.on('response', () => pieces.destroy());
      pieces.on('error', () => out.destroy());
      pieces.pipe(out);
    } else out.end(whole);
  });

export const openLine = async (api: Api): Promise<Line> => {
  let taken = 0;
  const server = serve(api, (bytes) => {
    taken += bytes;
  });
  await new Promise<void>((done) => server.listen(0, HOST, done));
  const { port } = server.address() as AddressInfo;
  const agent = new Agent({ keepAlive: true, maxSockets: 64 });
  return {
    ask: (method, path, sent = {}) => askOnce(agent, port, { ...sent, method, path }),
    taken: () => taken,
    close: () =>
      new Promise((done) => {
        agent.destroy();
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
};
