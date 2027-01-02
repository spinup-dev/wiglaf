// A socket that the test holds in its hand: how fast the other side reads, and where the line breaks. The door sees only what a real one
// shows. A frame is there once its last byte was read, so a break in the middle of a message loses that whole message.
import type { Millis } from '../../../packages/protocol/src/index.ts';
import type { Socket } from './door.ts';

const OPEN = 1;
const CLOSING = 2;
const CLOSED = 3;
const bytesOf = (text: string): number => Buffer.byteLength(text);
/** What a server may say when it closes: RFC 6455, 7.4. A real one throws at anything else. */
const isCloseCode = (code: number): boolean =>
  (code >= 1000 && code <= 1014 && ![1004, 1005, 1006].includes(code)) || (code >= 3000 && code <= 4999);

export interface LineOptions {
  now: () => Millis;
  /** A frame that was read to its end, and when that was. */
  onFrame: (text: string, at: Millis) => void;
  /** Bytes a second that the device reads. Everything at once when it's left out. */
  rate?: number;
}
type Waiting = { text: string; left: number };
type Heard = { message: (event: { data: unknown }) => void; close: (event: object) => void };

export class Line implements Socket {
  readyState = OPEN;
  /** All that was read, also of a frame that never came to its end. */
  readBytes = 0;
  /** The most that ever waited for this device. */
  mostWaiting = 0;
  /** What the door closed it with, and when. */
  closed: { at: Millis; code: number | undefined; reason: string } | undefined;
  /** True when the device lost it, whether or not the server knows. */
  isCut = false;

  private readonly options: LineOptions;
  private rate: number;
  private waiting: Waiting[] = [];
  private readonly underWay: (string | Uint8Array)[] = [];
  private flowedAt: Millis;
  private cutAt = Number.POSITIVE_INFINITY;
  private cutIn: { type: string; told: boolean } | undefined;
  private isToldOfCut = true;
  private readonly heard: { [K in keyof Heard]: Heard[K][] } = { message: [], close: [] };

  constructor(options: LineOptions) {
    this.options = options;
    this.rate = options.rate ?? Number.POSITIVE_INFINITY;
    this.flowedAt = options.now();
  }

  // ---------------------------------------------------------------- what the door sees
  get bufferedAmount(): number {
    this.flow();
    return this.waiting.reduce((sum, { left }) => sum + left, 0);
  }
  send(text: string): void {
    if (typeof text !== 'string') throw new TypeError('A message is the JSON of one text frame');
    if (this.readyState !== OPEN) return;
    this.flow();
    this.waiting.push({ text, left: bytesOf(text) });
    this.mostWaiting = Math.max(this.mostWaiting, this.bufferedAmount);
  }
  close(code?: number, reason = ''): void {
    if (code !== undefined && !isCloseCode(code)) throw new TypeError(`${code} is no code to close with`);
    if (bytesOf(reason) > 123) throw new TypeError('The reason is too long');
    if (this.readyState !== OPEN) return;
    this.closed = { at: this.options.now(), code, reason };
    this.readyState = CLOSING;
    this.end();
  }
  addEventListener(type: 'message' | 'close' | 'error', listener: (event: never) => void): void {
    if (type === 'message') this.heard.message.push(listener as Heard['message']);
    if (type === 'close') this.heard.close.push(listener as Heard['close']);
  }

  // ---------------------------------------------------------------- what the device does
  /** It's on its way, and reaches the door with the next `arrive()`, as in a real one. Also when the door has closed the line by then. */
  say(message: unknown): void {
    this.underWay.push(
      typeof message === 'string' || message instanceof Uint8Array ? message : JSON.stringify(message),
    );
  }
  /** What the device said comes in. True when there was anything. */
  arrive(): boolean {
    const messages = this.underWay.splice(0);
    for (const data of messages) for (const listener of this.heard.message) listener({ data });
    return messages.length > 0;
  }
  readAt(rate: number): void {
    this.flow();
    this.rate = rate;
  }
  /** The line breaks now. A server that isn't told goes on sending to nobody. */
  cut(told = true): void {
    if (this.isCut || this.readyState !== OPEN) return;
    this.isCut = true;
    this.waiting = [];
    this.underWay.length = 0;
    if (told) this.end();
    else this.rate = 0;
  }
  /** It breaks as soon as so many more bytes were read, wherever in a message that is. */
  cutAfter(bytes: number, told = true): void {
    this.cutAt = this.readBytes + bytes;
    this.isToldOfCut = told;
  }
  /** It breaks in the middle of the next message of this type. */
  cutInside(type: string, told = true): void {
    this.cutIn = { type, told };
  }

  /** Reads as far as the clock lets it. */
  flow(): void {
    const now = this.options.now();
    while (!this.isCut && this.readyState === OPEN) {
      const [first] = this.waiting;
      if (!first || !this.readToEnd(first, now)) break;
      this.waiting.shift();
      this.options.onFrame(first.text, this.flowedAt);
    }
    this.flowedAt = now;
  }

  /** False when there wasn't time for the whole frame, or the line broke in it. */
  private readToEnd(first: Waiting, now: Millis): boolean {
    this.aimInside(first);
    const isSlow = this.rate !== Number.POSITIVE_INFINITY;
    const could = isSlow ? ((now - this.flowedAt) * this.rate) / 1000 : first.left;
    const read = Math.min(first.left, could, this.cutAt - this.readBytes);
    first.left -= read;
    this.readBytes += read;
    if (isSlow && read > 0) this.flowedAt += (read / this.rate) * 1000;
    if (this.readBytes >= this.cutAt) this.cut(this.isToldOfCut);
    return !this.isCut && first.left < 1e-6;
  }
  private aimInside(first: Waiting): void {
    const aim = this.cutIn;
    if (!aim || (JSON.parse(first.text) as { type: string }).type !== aim.type) return;
    this.cutIn = undefined;
    this.cutAfter(first.left / 2, aim.told);
  }
  /** As in a real one, the server hears of the end a moment later. */
  private end(): void {
    queueMicrotask(() => {
      this.readyState = CLOSED;
      for (const listener of this.heard.close) listener({});
    });
  }
}
