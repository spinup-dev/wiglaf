import type { Caller, ClientCommand, CommandAnswer } from '../../../protocol/src/index.ts';
import { answerOf, failedOf, withoutDetail } from '../domain/messages.ts';
import type { LiveActor } from '../domain/ports.ts';

/** One message of a device, and what may go back to it. An actor that throws is an INTERNAL. */
export const askActor = async (ask: {
  actor: LiveActor;
  caller: Caller;
  command: ClientCommand;
  broke(error: unknown): void;
}): Promise<CommandAnswer> => {
  const { actor, caller, command, broke } = ask;
  try {
    if (command.type !== 'run_command') return answerOf(await actor.send(caller, command));
    return withoutDetail(await actor.run(caller, command.command, command.input, command.idempotencyKey));
  } catch (error) {
    broke(error);
    return failedOf({ code: 'INTERNAL' });
  }
};
