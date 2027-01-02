import type { Millis, Ref } from '../../protocol/src/index.ts';

/** One line to an actor, such as a WebSocket. */
export interface Line {
  send(text: string): void;
  close(): void;
}
export type LineListener = {
  opened(): void;
  heard(text: string): void;
  /** Also when it never opened. */
  closed(code: number): void;
};
export type Asked = {
  method: 'GET' | 'POST';
  /** From /api on. */
  path: string;
  headers?: Readonly<Record<string, string>>;
  /** Goes out as JSON, and a Blob as it is. */
  body?: unknown;
  /** How much of the body is out, from 0 to 1. */
  progress?(share: number): void;
};
export type Answered = { status: number /** What the JSON said. */; body: unknown };

/** What's kept on the device: texts under names. */
export interface DeviceStore {
  read(key: string): Promise<string | null>;
  /** All of them or none. null takes one away. */
  write(changes: Readonly<Record<string, string | null>>): Promise<void>;
  keys(): Promise<readonly string[]>;
  /** Leaves nothing, also not in the file below it. */
  clear(): Promise<void>;
}
export interface DeviceClock {
  now(): Millis;
  /** Gives back what calls it off. */
  after(ms: number, run: () => void): () => void;
}
/** What the device itself says about its connection. It may say yes while nothing gets through. */
export interface DeviceNetwork {
  isOnline(): boolean;
  listen(changed: (isOnline: boolean) => void): () => void;
}
/** Everything the client uses from outside. It has no other clock, timer, network, storage or chance. */
export type ClientNeeds = {
  /** Rejects when there's no connection. Any status is an answer. */
  ask(asked: Asked): Promise<Answered>;
  /** `path` begins with /socket/. */
  connect(path: string, protocols: readonly string[], listener: LineListener): Line;
  store: DeviceStore;
  clock: DeviceClock;
  network: DeviceNetwork;
  newKey(): string;
  /** Goes to the page of a thing. */
  open(ref: Ref): void;
};
