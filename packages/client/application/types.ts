import type {
  ActorKey,
  Client,
  CommandAnswer,
  Me,
  ReadState,
  Ref,
  Result,
  WorkspaceId,
  WriteId,
} from '../../protocol/src/index.ts';
import type { LineState } from './actor-line.ts';
import type { Waiting } from './outbox.ts';
import type { Question } from './reads.ts';

/** A message as a screen gives it: the key is made here. */
export type Sendable = Parameters<Client['send']>[0];
/** Who is here, where, and whether there's a line. The same object until one of them changes. */
export type Here = { readonly line: LineState; readonly me: Me; readonly workspaceId: WorkspaceId };
/** What the hooks stand on. */
export type Ground = {
  here(): Here;
  onHere(listener: () => void): () => void;
  /** false once nobody is signed in any more. */
  isOpen(): boolean;
  stateOf(question: Question): ReadState<unknown>;
  listen(question: Question, listener: () => void): () => void;
  again(question: Question): void;
  /** Runs a command under a key that undo can name. */
  press(command: WriteId, input: unknown, on?: ActorKey): { key: string; answer: Promise<CommandAnswer> };
  /** switchTo() for a button: what goes wrong comes as an `error` event. */
  goTo(ws: WorkspaceId): void;
  /** The same list until something in it changed. */
  waiting(): readonly Waiting[];
};
export interface OpenClient extends Client {
  connection(): Here;
  /** Done when the other workspace is open and nothing of the first is left. What couldn't go out in a few seconds is refused. */
  switchTo(ws: WorkspaceId): Promise<void>;
  /** The tab or the app closes. What waits stays on the device. */
  close(): Promise<void>;
  /** What was pressed and isn't there yet, in order, also from a tab that was closed. With `refused` it won't go any more. */
  waiting(): readonly Waiting[];
  /** Takes away one that was refused, once the person has seen it. */
  forget(key: string): void;
  /** Goes to the page of a thing. */
  open(ref: Ref): void;
  readonly ground: Ground;
}
export type Opened = Result<OpenClient>;
