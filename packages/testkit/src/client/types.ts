import type {
  Client,
  ClientCommand,
  CommandAnswer,
  CommandId,
  Hooks,
  InputOf,
  Me,
  OutputOf,
  Ref,
  ServerEvent,
} from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../../world/index.ts';

export type Line = 'online' | 'offline' | 'behind';

/** What a command gives: an answer, a function that works it out, or 'never', so that the screen stays at loading or sending. */
export type How<C extends CommandId> =
  CommandAnswer<OutputOf<C>> | 'never' | ((input: InputOf<C>) => CommandAnswer<OutputOf<C>>);

export interface FakeClientOptions {
  /** More workspaces of the same person, for switchTo(). Each needs an id of its own. */
  others?: readonly LanternWorld[];
  /** What GET /me gives. Left out: the person whose world it is. */
  me?: Partial<Me>;
  line?: Line;
}

/** The client of a screen's test. It has the four hooks beside it, and what a test needs to play the server. */
export interface FakeClient extends Client, Hooks {
  /** News from the server, as the socket brings it. */
  emit(event: ServerEvent): void;
  setLine(line: Line): void;
  /** What the server has from now on. A screen sees it as with the real one: when an event names it, or after again(). */
  setWorld(world: LanternWorld): void;
  /** What one command gives from now on, in place of what the world says. */
  answer<C extends CommandId>(command: C, how: How<C>): void;
  /** Everything that was run or sent, in order. Reads aren't in it. */
  readonly sent: readonly ClientCommand[];
  /** Everything that open() was called with. */
  readonly opened: readonly Ref[];
}
