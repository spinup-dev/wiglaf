// The small HTTP ground the F11 contracts run on: real localhost servers, a JSON client and a request collector.
// Everything created here is tracked, so an afterEach can close it even when an assertion fails mid-test.
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  request,
  type Server,
  type ServerResponse,
} from 'node:http';

export interface ListenHandle {
  server: Server;
  port: number;
  url: string;
  close: () => Promise<void>;
}

const servers = new Set<Server>();

const closeServer = (server: Server): Promise<void> =>
  new Promise((resolve) => {
    if (!server.listening) {
      servers.delete(server);
      resolve();
      return;
    }
    // The telemetry exporter may keep an idle keep-alive connection; don't let it hold the door open.
    server.closeAllConnections?.();
    server.close(() => {
      servers.delete(server);
      resolve();
    });
  });

/** Close every server a test or a kit started. Safe to call more than once. */
export const closeAllServers = async (): Promise<void> => {
  await Promise.all([...servers].map((server) => closeServer(server)));
};

/** Listen on an ephemeral localhost port. The handler owns the response. */
export const listen = (handler: (req: IncomingMessage, res: ServerResponse) => void): Promise<ListenHandle> =>
  new Promise((resolve, reject) => {
    const server = createServer(handler);
    servers.add(server);
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('the sample server got no TCP port'));
        return;
      }
      const port = address.port;
      resolve({ server, port, url: `http://127.0.0.1:${port}`, close: () => closeServer(server) });
    });
  });

export interface CallOptions {
  method?: 'GET' | 'POST';
  host: string;
  port: number;
  path: string;
  headers?: Readonly<Record<string, string>>;
  body?: string;
}

export interface CallResult {
  status: number;
  body: string;
  headers: IncomingHttpHeaders;
}

/** A minimal HTTP/1.1 client. Tests use this instead of fetch, which the repo's lint keeps for the net door. */
export const call = (options: CallOptions): Promise<CallResult> =>
  new Promise((resolve, reject) => {
    const req = request(
      {
        method: options.method ?? 'GET',
        host: options.host,
        port: options.port,
        path: options.path,
        ...(options.headers ? { headers: options.headers } : {}),
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body, headers: res.headers }));
      },
    );
    req.on('error', reject);
    if (options.body !== undefined) req.write(options.body);
    req.end();
  });

export const get = async (url: string, headers?: Readonly<Record<string, string>>): Promise<CallResult> => {
  const u = new URL(url);
  return call({
    host: u.hostname,
    port: Number(u.port),
    path: `${u.pathname}${u.search}`,
    ...(headers ? { headers } : {}),
  });
};

/** Read a whole request body as UTF-8. */
export const readBody = (req: IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
      body += chunk;
    });
    req.on('end', () => resolve(body));
  });

/** Write a JSON response and end it. */
export const sendJson = (res: ServerResponse, status: number, value: unknown): void => {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
  res.end(body);
};

export interface CollectedRequest {
  path: string;
  headers: IncomingHttpHeaders;
  body: string;
}

export interface Collector extends ListenHandle {
  requests: CollectedRequest[];
}

/** An HTTP receiver that records every request: the fake OTLP endpoint and the fake ALERT_WEBHOOK. */
export const startCollector = async (): Promise<Collector> => {
  const requests: CollectedRequest[] = [];
  const handle = await listen((req, res) => {
    void readBody(req).then((body) => {
      requests.push({ path: req.url ?? '/', headers: req.headers, body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });
  return { ...handle, requests };
};

/** Poll until `want` parsed items are available or the time is up. */
export const waitFor = async <T>(read: () => T[], want: number, timeoutMs = 4000): Promise<T[]> => {
  const started = Date.now();
  for (;;) {
    const items = read();
    if (items.length >= want || Date.now() - started > timeoutMs) return items;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
};
