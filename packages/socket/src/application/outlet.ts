import type { ServerEvent } from '../../../protocol/src/index.ts';
import { BROKEN, type Closing } from '../domain/closing.ts';
import { ALMOST_READ, MOST_UNREAD, MOST_WAITING } from '../domain/limits.ts';
import type { Socket } from '../domain/ports.ts';

const OPEN = 1;

/** One socket, and how far its device is with reading. After close() nothing goes out any more. */
export class Outlet {
  readonly #socket: Socket;
  #isClosed = false;
  #mostNow = MOST_WAITING;

  constructor(socket: Socket) {
    this.#socket = socket;
  }

  get isOpen(): boolean {
    return !this.#isClosed && this.#socket.readyState === OPEN;
  }
  hasRoom(): boolean {
    const waiting = this.#socket.bufferedAmount;
    if (waiting < MOST_WAITING) this.#mostNow = MOST_WAITING;
    return waiting < this.#mostNow;
  }
  isAlmostRead(): boolean {
    return this.#socket.bufferedAmount <= ALMOST_READ;
  }
  isStuck(): boolean {
    return this.#socket.bufferedAmount > MOST_UNREAD;
  }
  /** After a large snapshot. Otherwise the very next piece would find no room, and bring the same snapshot again and again. */
  countFromHere(): void {
    this.#mostNow = this.#socket.bufferedAmount + MOST_WAITING;
  }
  say(event: ServerEvent): void {
    this.sayText(JSON.stringify(event));
  }
  sayText(text: string): void {
    if (!this.isOpen) return;
    try {
      this.#socket.send(text);
    } catch {
      // It broke under our hands. What it missed is there when the device comes back, and the next device must get its turn.
      this.close(BROKEN);
    }
  }
  close({ code, reason }: Closing): void {
    if (this.#isClosed) return;
    this.#isClosed = true;
    try {
      if (this.#socket.terminate && this.#socket.bufferedAmount > 0) this.#socket.terminate();
      else this.#socket.close(code, reason);
    } catch {
      // A socket that can't be closed is gone already.
    }
  }
}
