import {
  type ApprovalStatus,
  type ClientCommand,
  COMMANDS,
  type CommandAnswer,
  type CommandId,
  type ErrorCode,
  type InputOf,
  type Result,
  schemas,
  type UserId,
  type WorkspaceId,
} from '../../../protocol/src/index.ts';
import { type LanternWorld, queryWorld } from '../../world/index.ts';
import { decideCard } from '../cards.ts';
import { ok } from '../core.ts';
import { mayDo } from '../rights.ts';
import { roleIn } from './me.ts';
import { plainCard } from './plain-card.ts';
import type { How } from './types.ts';

type Answer = CommandAnswer | 'never';
type Deciding = Extract<ClientCommand, { type: 'decide_approval' }>;
type Failed = Extract<CommandAnswer, { kind: 'failed' }>;
export const failed = (code: ErrorCode): Failed => ({ kind: 'failed', error: { code } });

const isCommand = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);

/** A world says what isn't in it with these words, and everything else it says is a mistake in the test. */
const readWorld = (world: LanternWorld, command: CommandId, input: Record<string, unknown>): CommandAnswer => {
  try {
    return { kind: 'done', output: queryWorld(world, { command, args: input }) };
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    if (why.endsWith('in this world')) return failed('NOT_FOUND');
    throw new Error(`${why}. Give the fake client one: client.answer('${command}', ...)`, { cause: error });
  }
};

/** What stands behind the fake client: a world for each workspace, and the answers that a test gave. */
export class FakeServer {
  readonly #worlds: Map<WorkspaceId, LanternWorld>;
  readonly #given = new Map<CommandId, (input: unknown) => Answer>();
  #cards = 0;
  isSignedOut = false;

  constructor(worlds: readonly LanternWorld[]) {
    this.#worlds = new Map(worlds.map((world) => [world.workspace.id, world]));
  }

  worldOf(ws: WorkspaceId): LanternWorld | undefined {
    return this.#worlds.get(ws);
  }

  setWorld(world: LanternWorld): void {
    this.#worlds.set(world.workspace.id, world);
  }

  give<C extends CommandId>(command: C, how: How<C>): void {
    this.#given.set(command, (input) => (typeof how === 'function' ? how(input as InputOf<C>) : how));
  }

  /** In the order of the real door: who, which command, what was given, the right, and then the act. */
  ask(ws: WorkspaceId, by: UserId, command: string, given: unknown): Answer {
    const world = this.worldOf(ws);
    if (this.isSignedOut) return failed('NOT_SIGNED_IN');
    if (!world || !isCommand(command)) return failed('NOT_FOUND');
    const input = schemas.server.commands[command].input.safeParse(given);
    if (!input.success) return failed('BAD_INPUT');
    const own = this.#given.get(command);
    if (own) return own(input.data);
    const { right, usedBy } = COMMANDS[command];
    if (usedBy === 'agent' || !mayDo(roleIn(world), right)) return failed('NOT_ALLOWED');
    return this.#act(world, by, command, input.data as Record<string, unknown>);
  }

  #act(world: LanternWorld, by: UserId, command: CommandId, input: Record<string, unknown>): CommandAnswer {
    const { risk } = COMMANDS[command];
    if (risk === 'read') return readWorld(world, command, input);
    if (risk === 'consequential') {
      this.#cards += 1;
      const card = plainCard({ n: this.#cards, command, input, by, at: world.workspace.at });
      this.setWorld({ ...world, approvals: [...world.approvals, card] });
      return { kind: 'waiting', approvalId: card.id };
    }
    if (schemas.server.commands[command].output.safeParse(undefined).success)
      return { kind: 'done', output: undefined };
    throw new Error(
      `The fake client doesn't know what ${command} gives back. Say it: client.answer('${command}', ...)`,
    );
  }

  /** A yes or a no. The card keeps it, so a second one is refused. */
  decide(ws: WorkspaceId, by: UserId, command: Omit<Deciding, 'idempotencyKey'>): Result<ApprovalStatus> {
    const world = this.worldOf(ws);
    const at = world?.workspace.at ?? 0;
    const card = world?.approvals.find(({ id }) => id === command.approvalId);
    const decided = decideCard(card, command, at);
    if (!decided.ok || !world) return decided;
    const status = decided.value;
    const approvals = world.approvals.map((one) =>
      one === card ? { ...one, status, decidedBy: by, decidedAt: at, decidedOn: 'web' as const } : one,
    );
    this.setWorld({ ...world, approvals });
    return ok(status);
  }
}
