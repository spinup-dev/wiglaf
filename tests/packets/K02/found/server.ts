// A real WebSocket server on localhost, since the repo has none yet and `ws` isn't a package of ours. It speaks RFC 6455 over a real socket of
// node:http, and shows the door what `ws` 8 shows: `bufferedAmount` is what Node still holds, `close()` waits up to 30 seconds for the other
// side, and `terminate()` doesn't. With WS=<folder of ws> in the environment, the same tests run on the real `ws`.
import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { pathToFileURL } from 'node:url';
import type { Socket } from '../door.ts';

/** What `ws` has beside a standard WebSocket, and the door takes when it's there. */
export interface ServerSocket extends Socket {
  terminate(): void;
}
type Welcome = (socket: ServerSocket, path: string) => void;
type Listeners = {
  message: ((event: { data: unknown }) => void)[];
  close: ((event: object) => void)[];
  error: ((event: object) => void)[];
};
interface Frame {
  kind: number;
  body: Buffer;
  /** How many bytes it took. */
  size: number;
}

const TEXT = 1;
const CLOSE = 8;
const PING = 9;
const WAIT_FOR_CLOSE_MS = 30_000;

const frameOf = (kind: number, body: Buffer): Buffer => {
  const isShort = body.length < 126;
  const isMiddle = !isShort && body.length < 65_536;
  const head = Buffer.alloc(isShort ? 2 : isMiddle ? 4 : 10);
  head[0] = 0x80 | kind;
  head[1] = isShort ? body.length : isMiddle ? 126 : 127;
  if (isMiddle) head.writeUInt16BE(body.length, 2);
  else if (!isShort) head.writeBigUInt64BE(BigInt(body.length), 2);
  return Buffer.concat([head, body]);
};
/** How long its body is, and where its mask stands. Nothing when that hasn't come yet. */
const measure = (bytes: Buffer): { length: number; at: number } | undefined => {
  const short = bytes.length < 2 ? 0 : bytes.readUInt8(1) & 0x7f;
  const at = short === 126 ? 4 : short === 127 ? 10 : 2;
  if (bytes.length < at + 4) return undefined;
  if (at === 2) return { length: short, at };
  return { length: at === 4 ? bytes.readUInt16BE(2) : Number(bytes.readBigUInt64BE(2)), at };
};
/** The first whole frame in what came, as a client sends it: always with a mask. */
const readFrame = (bytes: Buffer): Frame | undefined => {
  const found = measure(bytes);
  const size = found ? found.at + 4 + found.length : Number.POSITIVE_INFINITY;
  if (!found || bytes.length < size) return undefined;
  const mask = bytes.subarray(found.at, found.at + 4);
  const body = Buffer.from(bytes.subarray(found.at + 4, size));
  for (const [n, byte] of body.entries()) body[n] = byte ^ (mask[n % 4] ?? 0);
  return { kind: bytes.readUInt8(0) & 0x0f, body, size };
};

class OwnSocket implements ServerSocket {
  readyState = 1;
  readonly #wire: Duplex;
  readonly #heard: Listeners = { message: [], close: [], error: [] };
  #rest: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  #wait: NodeJS.Timeout | undefined;

  constructor(wire: Duplex, first: Buffer) {
    this.#wire = wire;
    wire.on('data', (bytes: Buffer) => this.#take(bytes));
    wire.on('error', () => {
      for (const listener of this.#heard.error) listener({});
    });
    wire.on('close', () => this.#gone());
    if (first.length) queueMicrotask(() => this.#take(first));
  }
  get bufferedAmount(): number {
    return this.#wire.writableLength;
  }
  send(text: string): void {
    if (this.readyState === 1) this.#wire.write(frameOf(TEXT, Buffer.from(text)));
  }
  close(code = 1000, reason = ''): void {
    if (this.readyState !== 1) return;
    this.readyState = 2;
    const body = Buffer.alloc(2);
    body.writeUInt16BE(code);
    this.#wire.write(frameOf(CLOSE, Buffer.concat([body, Buffer.from(reason)])));
    this.#wait = setTimeout(() => this.#wire.destroy(), WAIT_FOR_CLOSE_MS);
  }
  terminate(): void {
    this.readyState = 2;
    this.#wire.destroy();
  }
  addEventListener(type: keyof Listeners, listener: (event: never) => void): void {
    (this.#heard[type] as ((event: never) => void)[]).push(listener);
  }

  #take(bytes: Buffer): void {
    this.#rest = Buffer.concat([this.#rest, bytes]);
    for (let frame = readFrame(this.#rest); frame; frame = readFrame(this.#rest)) {
      this.#rest = this.#rest.subarray(frame.size);
      this.#hear(frame);
    }
  }
  #hear({ kind, body }: Frame): void {
    if (kind === PING) this.#wire.write(frameOf(10, body));
    else if (kind === CLOSE) {
      if (this.readyState === 1) this.#wire.write(frameOf(CLOSE, body));
      this.readyState = 2;
      this.#wire.end();
    } else if (kind < CLOSE && this.readyState === 1) {
      const data = kind === TEXT ? body.toString('utf8') : body;
      for (const listener of this.#heard.message) listener({ data });
    }
  }
  #gone(): void {
    clearTimeout(this.#wait);
    this.readyState = 3;
    for (const listener of this.#heard.close) listener({});
  }
}

type Upgrade = (request: IncomingMessage, wire: Duplex, first: Buffer) => void;
const ownUpgrade =
  (welcome: Welcome): Upgrade =>
  (request, wire, first) => {
    const key = `${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`;
    const accept = createHash('sha1').update(key).digest('base64');
    wire.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    welcome(new OwnSocket(wire, first), request.url ?? '/');
  };
const upgradeOfWs = async (folder: string, welcome: Welcome): Promise<Upgrade> => {
  const { WebSocketServer } = await import(/* @vite-ignore */ pathToFileURL(join(folder, 'wrapper.mjs')).href);
  const server = new WebSocketServer({ noServer: true });
  return (request, wire, first) =>
    server.handleUpgrade(request, wire, first, (socket: ServerSocket) => welcome(socket, request.url ?? '/'));
};

/** Gives its port, and what stops it. */
export const serve = async (welcome: Welcome): Promise<{ port: number; stop(): void }> => {
  const http = createServer();
  const wires = new Set<Duplex>();
  const folder = process.env.WS;
  const upgrade = folder ? await upgradeOfWs(folder, welcome) : ownUpgrade(welcome);
  http.on('upgrade', (request, wire, first) => {
    wires.add(wire);
    upgrade(request, wire, first);
  });
  await new Promise<void>((resolve) => {
    http.listen(0, '127.0.0.1', resolve);
  });
  const stop = (): void => {
    for (const wire of wires) wire.destroy();
    http.close();
  };
  return { port: (http.address() as AddressInfo).port, stop };
};
