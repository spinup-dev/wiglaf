// The network between a device and the server: a real line on localhost that a test can break after any byte, or hold still.
import { type AddressInfo, connect, createServer, type Socket } from 'node:net';

export class Road {
  /** Bytes that reached the device, over all its lines. */
  passed = 0;
  /** It breaks once so many more bytes went to the device. */
  breaksAfter = Number.POSITIVE_INFINITY;
  port = 0;
  readonly #ends = new Set<Socket>();
  readonly #fromServer = new Set<Socket>();
  readonly #server = createServer((device) => this.#join(device));
  readonly #to: number;
  #isStill = false;

  constructor(to: number) {
    this.#to = to;
  }
  async open(): Promise<this> {
    await new Promise<void>((resolve) => {
      this.#server.listen(0, '127.0.0.1', resolve);
    });
    this.port = (this.#server.address() as AddressInfo).port;
    return this;
  }
  /** The device takes nothing more, as a phone that sleeps. Nobody is told. */
  holdStill(): void {
    this.#isStill = true;
    for (const end of this.#fromServer) end.pause();
  }
  goOn(): void {
    this.#isStill = false;
    for (const end of this.#fromServer) end.resume();
  }
  cut(): void {
    for (const end of this.#ends) end.destroy();
  }
  close(): void {
    this.cut();
    this.#server.close();
  }

  #join(device: Socket): void {
    const server = connect(this.#to, '127.0.0.1');
    for (const end of [device, server]) {
      this.#ends.add(end);
      end.on('error', () => undefined);
      end.on('close', () => {
        this.#ends.delete(end);
        this.#fromServer.delete(end);
      });
    }
    this.#fromServer.add(server);
    if (this.#isStill) server.pause();
    device.on('data', (bytes) => server.write(bytes));
    device.on('close', () => server.destroy());
    server.on('end', () => device.end());
    server.on('close', () => device.destroy());
    server.on('data', (bytes: Buffer) => this.#pass(device, bytes));
  }
  #pass(device: Socket, bytes: Buffer): void {
    const part = bytes.subarray(0, this.breaksAfter);
    this.breaksAfter -= part.length;
    this.passed += part.length;
    device.write(part, () => {
      if (this.breaksAfter <= 0) device.destroy();
    });
  }
}
